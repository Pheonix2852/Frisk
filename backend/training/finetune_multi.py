"""
Multi-Dataset Fine-tuning Script for Phishing URL Detection
Train a 2nd model using all available URL datasets
"""

import os
import sys
import json
import argparse
import numpy as np
import pandas as pd
import torch
from datetime import datetime

# Set environment variables before importing transformers
os.environ["TOKENIZERS_PARALLELISM"] = "false"

from transformers import (
    AutoTokenizer,
    AutoModelForSequenceClassification,
    TrainingArguments,
    Trainer,
    DataCollatorWithPadding,
    EarlyStoppingCallback
)
from peft import LoraConfig, get_peft_model, TaskType
from datasets import Dataset, concatenate_datasets


def load_json_dataset(json_path: str, max_samples: int = None) -> pd.DataFrame:
    """Load combined_full.json dataset"""
    print(f"\n📁 Loading JSON: {json_path}")
    with open(json_path, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    df = pd.DataFrame(data)
    # Expected columns: 'text', 'label'
    if 'text' not in df.columns:
        raise ValueError(f"JSON missing 'text' column. Found: {df.columns.tolist()}")
    
    if max_samples and len(df) > max_samples:
        df = df.sample(n=max_samples, random_state=42)
    
    print(f"   Loaded {len(df):,} samples (label distribution: {df['label'].value_counts().to_dict()})")
    return df[['text', 'label']]


def load_csv_dataset(csv_path: str, max_samples: int = None, force_label: int = None) -> pd.DataFrame:
    """Load CSV dataset with URL and Label columns
    
    Args:
        csv_path: Path to CSV file
        max_samples: Maximum samples to load
        force_label: If set, override all labels with this value (useful for phishing-only datasets)
    """
    print(f"\n📁 Loading CSV: {csv_path}")
    df = pd.read_csv(csv_path)
    
    # Handle different column naming conventions
    url_col = None
    label_col = None
    
    for col in df.columns:
        if col.lower() == 'url':
            url_col = col
        elif col.lower() == 'label':
            label_col = col
    
    if url_col is None:
        raise ValueError(f"CSV missing URL column. Found: {df.columns.tolist()}")
    if label_col is None:
        raise ValueError(f"CSV missing Label column. Found: {df.columns.tolist()}")
    
    # Standardize columns
    df = df[[url_col, label_col]].copy()
    df.columns = ['text', 'label']
    
    # Clean data
    df = df.dropna()
    df['text'] = df['text'].astype(str)
    
    # Force label if specified (for phishing-only datasets)
    if force_label is not None:
        df['label'] = force_label
        print(f"   ⚠️ Forcing all labels to {force_label} (phishing-only dataset)")
    else:
        df['label'] = df['label'].astype(int)
    
    if max_samples and len(df) > max_samples:
        # Stratified sampling
        df_pos = df[df['label'] == 1]
        df_neg = df[df['label'] == 0]
        
        n_pos = min(len(df_pos), max_samples // 2)
        n_neg = min(len(df_neg), max_samples // 2)
        
        df = pd.concat([
            df_pos.sample(n=n_pos, random_state=42) if len(df_pos) > n_pos else df_pos,
            df_neg.sample(n=n_neg, random_state=42) if len(df_neg) > n_neg else df_neg
        ])
    
    print(f"   Loaded {len(df):,} samples (label distribution: {df['label'].value_counts().to_dict()})")
    return df


def balance_dataset(df: pd.DataFrame) -> pd.DataFrame:
    """Balance the dataset by undersampling the majority class"""
    pos_df = df[df['label'] == 1]
    neg_df = df[df['label'] == 0]
    
    min_count = min(len(pos_df), len(neg_df))
    
    if len(pos_df) > min_count:
        pos_df = pos_df.sample(n=min_count, random_state=42)
    if len(neg_df) > min_count:
        neg_df = neg_df.sample(n=min_count, random_state=42)
    
    balanced_df = pd.concat([pos_df, neg_df]).sample(frac=1, random_state=42).reset_index(drop=True)
    return balanced_df


def compute_metrics(eval_pred):
    """Compute metrics for evaluation"""
    logits, labels = eval_pred
    predictions = np.argmax(logits, axis=-1)
    
    # Accuracy
    accuracy = (predictions == labels).mean()
    
    # Precision, Recall, F1 for positive class (phishing = 1)
    tp = ((predictions == 1) & (labels == 1)).sum()
    fp = ((predictions == 1) & (labels == 0)).sum()
    fn = ((predictions == 0) & (labels == 1)).sum()
    
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0
    
    return {
        'accuracy': accuracy,
        'precision': precision,
        'recall': recall,
        'f1': f1
    }


def main():
    parser = argparse.ArgumentParser(description='Multi-dataset fine-tuning for phishing detection')
    
    # Dataset sampling arguments
    parser.add_argument('--json_samples', type=int, default=30000,
                        help='Max samples from combined_full.json')
    parser.add_argument('--domains_samples', type=int, default=30000,
                        help='Max samples from ALL-phishing-domains.csv')
    parser.add_argument('--urls_samples', type=int, default=30000,
                        help='Max samples from phishing_site_urls.csv')
    parser.add_argument('--balance', action='store_true', default=True,
                        help='Balance the dataset (undersample majority class)')
    
    # Training arguments
    parser.add_argument('--epochs', type=int, default=3, help='Number of training epochs')
    parser.add_argument('--batch_size', type=int, default=16, help='Training batch size')
    parser.add_argument('--learning_rate', type=float, default=2e-5, help='Learning rate')
    parser.add_argument('--output_dir', type=str, default='./models/distilbert-phishing-multi-lora',
                        help='Output directory for the model')
    
    args = parser.parse_args()
    
    print("=" * 60)
    print("🔥 MULTI-DATASET PHISHING DETECTION MODEL TRAINING")
    print("=" * 60)
    
    # Check GPU
    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cuda":
        print(f"\n🎮 GPU: {torch.cuda.get_device_name(0)}")
        print(f"   Memory: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB")
    else:
        print("\n⚠️ Running on CPU - this will be slow!")
    
    # Define dataset paths
    base_path = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    
    datasets_config = [
        {
            'path': os.path.join(base_path, 'data', 'combined_full.json'),
            'type': 'json',
            'max_samples': args.json_samples,
            'name': 'combined_full.json',
            'force_label': None  # Has proper labels
        },
        {
            'path': os.path.join(base_path, 'data', 'ALL-phishing-domains.csv'),
            'type': 'csv',
            'max_samples': args.domains_samples,
            'name': 'ALL-phishing-domains.csv',
            'force_label': 1  # These are ALL phishing domains - force label=1
        },
        {
            'path': os.path.join(base_path, 'data', 'ALL-phishing-links.csv'),
            'type': 'csv',
            'max_samples': args.domains_samples,
            'name': 'ALL-phishing-links.csv',
            'force_label': 1  # These are ALL phishing links - force label=1
        },
        {
            'path': os.path.join(base_path, 'data', 'phishing_site_urls_cleaned.csv'),
            'type': 'csv',
            'max_samples': args.urls_samples,
            'name': 'phishing_site_urls_cleaned.csv',
            'force_label': None  # Cleaned & labels corrected
        }
    ]
    
    # Load all datasets
    all_dataframes = []
    
    for ds_config in datasets_config:
        try:
            if ds_config['type'] == 'json':
                df = load_json_dataset(ds_config['path'], ds_config['max_samples'])
            else:
                df = load_csv_dataset(ds_config['path'], ds_config['max_samples'], ds_config.get('force_label'))
            
            df['source'] = ds_config['name']
            all_dataframes.append(df)
        except FileNotFoundError:
            print(f"⚠️ Skipping {ds_config['name']} - file not found")
        except Exception as e:
            print(f"⚠️ Error loading {ds_config['name']}: {e}")
    
    if not all_dataframes:
        print("❌ No datasets loaded!")
        return
    
    # Combine all datasets
    print("\n" + "=" * 60)
    print("📊 COMBINING DATASETS")
    print("=" * 60)
    
    combined_df = pd.concat(all_dataframes, ignore_index=True)
    
    # Remove duplicates based on URL text
    original_count = len(combined_df)
    combined_df = combined_df.drop_duplicates(subset=['text'])
    print(f"\nRemoved {original_count - len(combined_df):,} duplicate URLs")
    
    # Shuffle
    combined_df = combined_df.sample(frac=1, random_state=42).reset_index(drop=True)
    
    print(f"\n📊 Combined Dataset Statistics (before balancing):")
    print(f"   Total samples: {len(combined_df):,}")
    print(f"   Label distribution: {combined_df['label'].value_counts().to_dict()}")
    print(f"   Sources: {combined_df['source'].value_counts().to_dict()}")
    
    # Balance the dataset
    if args.balance:
        print("\n⚖️ Balancing dataset...")
        combined_df = balance_dataset(combined_df)
        print(f"   After balancing: {len(combined_df):,} samples")
        print(f"   Label distribution: {combined_df['label'].value_counts().to_dict()}")
    
    # Split into train/val/test
    train_size = int(0.8 * len(combined_df))
    val_size = int(0.1 * len(combined_df))
    
    train_df = combined_df[:train_size]
    val_df = combined_df[train_size:train_size + val_size]
    test_df = combined_df[train_size + val_size:]
    
    print(f"\n   Train: {len(train_df):,}")
    print(f"   Validation: {len(val_df):,}")
    print(f"   Test: {len(test_df):,}")
    
    # Load tokenizer and model
    print("\n" + "=" * 60)
    print("🤖 LOADING MODEL")
    print("=" * 60)
    
    model_name = "distilbert-base-uncased"
    tokenizer = AutoTokenizer.from_pretrained(model_name)
    model = AutoModelForSequenceClassification.from_pretrained(
        model_name,
        num_labels=2,
        id2label={0: "legitimate", 1: "phishing"},
        label2id={"legitimate": 0, "phishing": 1}
    )
    
    # Configure LoRA
    lora_config = LoraConfig(
        task_type=TaskType.SEQ_CLS,
        r=16,
        lora_alpha=32,
        lora_dropout=0.1,
        target_modules=["q_lin", "k_lin", "v_lin", "out_lin"],
        bias="none"
    )
    
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()
    
    # Tokenize datasets
    print("\n🔤 Tokenizing datasets...")
    
    def tokenize_function(examples):
        return tokenizer(
            examples['text'],
            padding='max_length',
            truncation=True,
            max_length=128
        )
    
    # Create HuggingFace datasets
    train_dataset = Dataset.from_pandas(train_df[['text', 'label']])
    val_dataset = Dataset.from_pandas(val_df[['text', 'label']])
    test_dataset = Dataset.from_pandas(test_df[['text', 'label']])
    
    train_dataset = train_dataset.map(tokenize_function, batched=True, remove_columns=['text'])
    val_dataset = val_dataset.map(tokenize_function, batched=True, remove_columns=['text'])
    test_dataset = test_dataset.map(tokenize_function, batched=True, remove_columns=['text'])
    
    # Training arguments
    training_args = TrainingArguments(
        output_dir=args.output_dir,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=args.batch_size * 2,
        warmup_steps=500,
        weight_decay=0.01,
        learning_rate=args.learning_rate,
        logging_dir=f"{args.output_dir}/logs",
        logging_steps=100,
        eval_strategy="steps",
        eval_steps=500,
        save_strategy="steps",
        save_steps=500,
        save_total_limit=2,
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        greater_is_better=True,
        fp16=False,  # Disabled for stability
        report_to="none",
        dataloader_num_workers=0,
        remove_unused_columns=False
    )
    
    # Data collator
    data_collator = DataCollatorWithPadding(tokenizer=tokenizer)
    
    # Initialize trainer
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
        data_collator=data_collator,
        compute_metrics=compute_metrics,
        callbacks=[EarlyStoppingCallback(early_stopping_patience=3)]
    )
    
    # Train
    print("\n" + "=" * 60)
    print("🚀 STARTING TRAINING")
    print("=" * 60)
    
    start_time = datetime.now()
    trainer.train()
    training_time = datetime.now() - start_time
    
    print(f"\n⏱️ Training completed in {training_time}")
    
    # Evaluate on test set
    print("\n" + "=" * 60)
    print("📈 EVALUATION ON TEST SET")
    print("=" * 60)
    
    test_results = trainer.evaluate(test_dataset)
    
    print(f"\n🎯 Test Results:")
    print(f"   Accuracy:  {test_results['eval_accuracy']:.2%}")
    print(f"   Precision: {test_results['eval_precision']:.2%}")
    print(f"   Recall:    {test_results['eval_recall']:.2%}")
    print(f"   F1 Score:  {test_results['eval_f1']:.2%}")
    
    # Save model
    print("\n" + "=" * 60)
    print("💾 SAVING MODEL")
    print("=" * 60)
    
    trainer.save_model(args.output_dir)
    tokenizer.save_pretrained(args.output_dir)
    
    # Save metrics
    metrics_path = os.path.join(args.output_dir, 'metrics.txt')
    with open(metrics_path, 'w') as f:
        f.write("Multi-Dataset Phishing Detection Model Metrics\n")
        f.write("=" * 50 + "\n\n")
        f.write(f"Training Date: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
        f.write(f"Training Duration: {training_time}\n\n")
        f.write("Datasets Used:\n")
        for ds in datasets_config:
            f.write(f"  - {ds['name']}: {ds['max_samples']} samples\n")
        f.write(f"\nTotal Training Samples: {len(train_df):,}\n")
        f.write(f"Validation Samples: {len(val_df):,}\n")
        f.write(f"Test Samples: {len(test_df):,}\n\n")
        f.write("Test Results:\n")
        f.write(f"  Accuracy:  {test_results['eval_accuracy']:.4f}\n")
        f.write(f"  Precision: {test_results['eval_precision']:.4f}\n")
        f.write(f"  Recall:    {test_results['eval_recall']:.4f}\n")
        f.write(f"  F1 Score:  {test_results['eval_f1']:.4f}\n")
    
    print(f"\n✅ Model saved to: {args.output_dir}")
    print(f"📄 Metrics saved to: {metrics_path}")
    
    print("\n" + "=" * 60)
    print("🎉 TRAINING COMPLETE!")
    print("=" * 60)


if __name__ == "__main__":
    main()
