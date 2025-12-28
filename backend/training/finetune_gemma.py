"""
Fine-tune Gemma 2B for Phishing Detection using LoRA
Simple fine-tuning without quantization (Windows-compatible)
"""

import os
import sys
import torch
import pandas as pd
from pathlib import Path
from datetime import datetime

from datasets import Dataset
from transformers import (
    AutoModelForSequenceClassification,
    AutoTokenizer,
    TrainingArguments,
    Trainer,
    DataCollatorWithPadding,
)
from peft import (
    LoraConfig,
    get_peft_model,
    TaskType,
)

# Configuration
MODEL_NAME = "google/gemma-2b-it"  # 3B instruction-tuned model
OUTPUT_DIR = "./models/gemma-phishing-lora"
DATASET_PATH = "D:/Hackathon/combined_full.json"  # JSON dataset with text/label

# Training hyperparameters
BATCH_SIZE = 4  # Increased for GPU
GRADIENT_ACCUMULATION = 4
LEARNING_RATE = 2e-4
NUM_EPOCHS = 2  # Reduced for faster training
MAX_LENGTH = 128  # Shorter for URL text


def load_and_prepare_dataset(data_path: str, sample_size: int = None):
    """Load JSON dataset and prepare for text classification."""
    print(f"Loading dataset from {data_path}...")
    
    # Support both JSON and CSV
    if data_path.endswith('.json'):
        import json
        with open(data_path, 'r') as f:
            data = json.load(f)
        df = pd.DataFrame(data)
        # Rename 'label' to 'phishing' for consistency
        if 'label' in df.columns and 'phishing' not in df.columns:
            df['phishing'] = df['label']
    else:
        df = pd.read_csv(data_path)
    
    if sample_size:
        # Stratified sampling - sample from each class
        phishing = df[df['phishing'] == 1].sample(min(len(df[df['phishing'] == 1]), sample_size // 2), random_state=42)
        legitimate = df[df['phishing'] == 0].sample(min(len(df[df['phishing'] == 0]), sample_size // 2), random_state=42)
        df = pd.concat([phishing, legitimate]).sample(frac=1, random_state=42)  # Shuffle
    
    print(f"Dataset shape: {df.shape}")
    print(f"Class distribution:\n{df['phishing'].value_counts()}")
    
    # Check if 'text' column already exists (JSON format)
    if 'text' in df.columns:
        # Already has text, just ensure label column
        df['label'] = df['phishing'].astype(int)
        print(f"\nSample input:\n{df['text'].iloc[0][:200]}...")
        
        # Convert to HF dataset and split
        full_dataset = Dataset.from_pandas(df[['text', 'label']].reset_index(drop=True))
        split_dataset = full_dataset.train_test_split(test_size=0.1, seed=42)
        return split_dataset['train'], split_dataset['test']
    
    # Otherwise, convert features to text description for LLM (CSV format)
    def features_to_text(row):
        
        # SSL/Security
        if row['tls_ssl_certificate'] == 0:
            text_parts.append("No SSL certificate")
        elif row['tls_ssl_certificate'] == 1:
            text_parts.append("Has SSL certificate")
        
        # Domain age (if available)
        if row['time_domain_activation'] != -1 and row['time_domain_expiration'] != -1:
            domain_age = row['time_domain_expiration'] - row['time_domain_activation']
            if domain_age < 365:
                text_parts.append("Recently registered domain")
        
        # Redirects
        if row['qty_redirects'] > 2:
            text_parts.append(f"Multiple redirects ({row['qty_redirects']})")
        
        # Parameters
        if row['qty_params'] > 5:
            text_parts.append(f"Many URL parameters ({row['qty_params']})")
        
        return "Analyze this URL: " + "; ".join(text_parts) + "."
    
    # Create text representations
    df['text'] = df.apply(features_to_text, axis=1)
    df['label'] = df['phishing'].astype(int)
    
    # Convert to HF dataset and split using datasets library
    full_dataset = Dataset.from_pandas(df[['text', 'label']].reset_index(drop=True))
    
    # Split 90/10 (no stratification needed for balanced dataset)
    split_dataset = full_dataset.train_test_split(test_size=0.1, seed=42)
    train_dataset = split_dataset['train']
    test_dataset = split_dataset['test']
    
    return train_dataset, test_dataset


def compute_metrics(eval_pred):
    """Compute evaluation metrics."""
    predictions, labels = eval_pred
    predictions = predictions.argmax(axis=-1)
    
    # Calculate metrics manually (no sklearn needed)
    correct = (predictions == labels).sum()
    total = len(labels)
    accuracy = correct / total
    
    # Binary classification metrics
    tp = ((predictions == 1) & (labels == 1)).sum()
    fp = ((predictions == 1) & (labels == 0)).sum()
    fn = ((predictions == 0) & (labels == 1)).sum()
    
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0
    f1 = 2 * (precision * recall) / (precision + recall) if (precision + recall) > 0 else 0
    
    return {
        'accuracy': float(accuracy),
        'f1': float(f1),
        'precision': float(precision),
        'recall': float(recall)
    }


def main(sample_size=20000):
    print("=" * 60)
    print("Frisk Phishing Detection - Gemma 2B Fine-tuning")
    print("=" * 60)
    
    # Check CUDA
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Using device: {device}")
    
    if device == "cuda":
        print(f"GPU: {torch.cuda.get_device_name(0)}")
        print(f"Memory: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB")
    else:
        print("WARNING: Training on CPU will be very slow!")
    
    # Load dataset
    train_dataset, test_dataset = load_and_prepare_dataset(
        DATASET_PATH, 
        sample_size=sample_size
    )
    
    print(f"\nTrain samples: {len(train_dataset)}")
    print(f"Test samples: {len(test_dataset)}")
    print(f"\nSample input:\n{train_dataset[0]['text'][:200]}...")
    
    print(f"\nLoading model: {MODEL_NAME}")
    print("Note: Using FP32/FP16 without quantization (Windows-compatible)")
    
    # Load tokenizer
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    
    # Load model for sequence classification (no quantization)
    # Use float32 to avoid NaN gradients
    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME,
        num_labels=2,
        torch_dtype=torch.float32,  # Use float32 for stable training
        trust_remote_code=True,
    )
    
    if device == "cuda":
        model = model.to(device)
    
    # Set pad token id
    model.config.pad_token_id = tokenizer.pad_token_id
    
    # LoRA configuration - adapt to model architecture
    if "distilbert" in MODEL_NAME.lower():
        # DistilBERT uses different attention module names
        target_modules = ["q_lin", "k_lin", "v_lin"]
    else:
        # Gemma/LLaMA style models
        target_modules = ["q_proj", "k_proj", "v_proj", "o_proj"]
    
    lora_config = LoraConfig(
        task_type=TaskType.SEQ_CLS,
        r=16,  # Rank
        lora_alpha=32,
        lora_dropout=0.1,
        target_modules=target_modules,
        bias="none",
    )
    
    # Apply LoRA
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()
    
    # Tokenize datasets
    def tokenize_function(examples):
        return tokenizer(
            examples['text'],
            padding='max_length',
            truncation=True,
            max_length=MAX_LENGTH,
        )
    
    print("\nTokenizing datasets...")
    train_dataset = train_dataset.map(tokenize_function, batched=True)
    test_dataset = test_dataset.map(tokenize_function, batched=True)
    
    # Data collator
    data_collator = DataCollatorWithPadding(tokenizer=tokenizer)
    
    # Training arguments
    training_args = TrainingArguments(
        output_dir=OUTPUT_DIR,
        num_train_epochs=NUM_EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        gradient_accumulation_steps=GRADIENT_ACCUMULATION,
        learning_rate=LEARNING_RATE,
        weight_decay=0.01,
        warmup_ratio=0.1,
        logging_steps=50,
        eval_strategy="steps",
        eval_steps=200,
        save_strategy="steps",
        save_steps=200,  # Match eval_steps
        save_total_limit=2,
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        greater_is_better=True,
        fp16=False,  # Disable fp16 for LoRA compatibility
        report_to="none",
        dataloader_num_workers=0,
    )
    
    # Trainer
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=test_dataset,
        tokenizer=tokenizer,
        data_collator=data_collator,
        compute_metrics=compute_metrics,
    )
    
    # Train
    print("\n" + "=" * 60)
    print("Starting training...")
    print("=" * 60)
    
    train_result = trainer.train()
    
    # Save model
    print(f"\nSaving model to {OUTPUT_DIR}")
    trainer.save_model(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    
    # Final evaluation
    print("\n" + "=" * 60)
    print("Final Evaluation")
    print("=" * 60)
    
    eval_results = trainer.evaluate()
    print(f"Accuracy: {eval_results['eval_accuracy']:.4f}")
    print(f"F1 Score: {eval_results['eval_f1']:.4f}")
    print(f"Precision: {eval_results['eval_precision']:.4f}")
    print(f"Recall: {eval_results['eval_recall']:.4f}")
    
    # Save metrics
    metrics_path = Path(OUTPUT_DIR) / "metrics.txt"
    with open(metrics_path, 'w') as f:
        f.write(f"Training completed: {datetime.now()}\n")
        f.write(f"Model: {MODEL_NAME}\n")
        f.write(f"Epochs: {NUM_EPOCHS}\n")
        f.write(f"Final metrics:\n")
        for key, value in eval_results.items():
            f.write(f"  {key}: {value}\n")
    
    print(f"\nTraining complete! Model saved to: {OUTPUT_DIR}")


if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser()
    parser.add_argument("--test", action="store_true", help="Use tiny model for testing pipeline")
    parser.add_argument("--sample-size", type=int, default=20000, help="Number of samples to use")
    args = parser.parse_args()
    
    # Override model for testing
    if args.test:
        print("TEST MODE: Using tiny DistilBERT model")
        MODEL_NAME = "distilbert-base-uncased"
        OUTPUT_DIR = "./models/test-phishing-lora"
        args.sample_size = 1000
    
    # Use open model if not authenticated for Gemma
    if "gemma" in MODEL_NAME.lower():
        print("\nNote: Gemma requires HuggingFace authentication.")
        print("Using DistilBERT instead (open model, no auth needed)")
        print("To use Gemma: huggingface-cli login\n")
        MODEL_NAME = "distilbert-base-uncased"
        OUTPUT_DIR = "./models/distilbert-phishing-lora"
    
    main(args.sample_size)
