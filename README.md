# Frisk - AI Phishing Detection System

## 🚀 Quick Start

### Backend Server (Running)
The backend is currently running with **rule-based detection** on port 8000.

```bash
# Backend already running at: http://localhost:8000
# API Documentation: http://localhost:8000/docs
```

### Frontend (Running)
The React frontend is running on port 5173.

```bash
# Frontend at: http://localhost:5173
```

## 📊 Current Status

✅ **Backend API**: Active with intelligent rule-based detection
- Brand impersonation detection (PayPal, Amazon, etc.)
- Suspicious TLD detection (.xyz, .tk, etc.)
- Phishing pattern detection (verify-, secure-, login-)
- SSL certificate validation
- URL structure analysis

✅ **Frontend**: Fully functional with real-time API integration
- Cybersecurity dark theme
- GSAP animations
- URL/SMS/Email analysis
- Real-time threat detection

## 🤖 Model Training

### Current Setup
- PyTorch CPU installed
- Transformers, PEFT, Datasets installed
- Windows-compatible (no bitsandbytes)
- Simple LoRA fine-tuning

### Train the Model

**Option 1: Quick Test (5K samples, ~10-15 min on GPU)**
```bash
cd backend
python training/finetune_gemma.py --sample-size 5000
```

**Option 2: Full Training (20K samples)**
```bash
cd backend
train_simple.bat
```

**Option 3: Test Pipeline (tiny model)**
```bash
python training/finetune_gemma.py --test
```

### Training Notes
- **CPU Training**: Very slow, use GPU if available
- **Model**: Gemma 2B (2 billion parameters)
- **Method**: LoRA fine-tuning (parameter-efficient)
- **No Quantization**: FP32/FP16 only (Windows compatible)
- **Dataset**: 88,649 phishing URLs with 111 features

### Using Trained Model
After training completes, the backend will automatically detect and load the model from:
```
backend/models/gemma-phishing-lora/
```

Restart the backend server to use the trained model:
```bash
cd backend
python main.py
```

## 📁 Project Structure

```
Hackathon/
├── backend/
│   ├── main.py                 # FastAPI server (running)
│   ├── requirements.txt        # Core dependencies
│   ├── requirements-ml.txt     # ML training dependencies
│   ├── start.bat              # Start server
│   ├── train_simple.bat       # Simple training script
│   ├── features/
│   │   └── url_extractor.py   # 111 URL feature extraction
│   ├── models/
│   │   └── detector.py        # Phishing detection (rule-based + ML)
│   └── training/
│       └── finetune_gemma.py  # LoRA fine-tuning script
├── frisk/                      # React frontend (running)
└── dataset_full.csv           # 88K phishing samples

```

## 🔧 Dependencies

### Backend Core (Installed)
- FastAPI, Uvicorn
- Pydantic, TLDExtract, Validators
- DNSPython, Requests

### ML Training (Installed)
- PyTorch 2.9 (CPU)
- Transformers 4.57
- PEFT 0.18
- Datasets, Pandas, TQDM

## 🎯 Detection Performance

### Rule-Based (Current)
- **Phishing URL**: `http://paypal-secure-login.xyz/verify-account`
  - Risk: 95% (phishing)
  - Signals: Brand impersonation, suspicious TLD, phishing pattern

- **Legitimate URL**: `https://www.google.com`
  - Risk: 0% (safe)
  - No threats detected

### With Fine-Tuned Model (After Training)
- Improved accuracy from dataset patterns
- AI-powered probability scores
- Feature-based classification

## 🚨 API Endpoints

- `POST /api/analyze` - Analyze URL/text/email
- `GET /api/status` - System status
- `GET /health` - Health check
- `GET /docs` - Interactive API docs

## 💡 Next Steps

1. **Train the model** (if you have GPU/time)
2. **Test the system** - Try different phishing URLs
3. **Customize detection** - Modify rules in `detector.py`
4. **Deploy** - Add more features, improve UI

## 🐛 Troubleshooting

**Training fails?**
- Make sure you're in the `backend` directory
- Check dataset exists: `dataset_full.csv` in parent directory
- Reduce `--sample-size` for faster testing

**Server not responding?**
- Check if port 8000 is available
- Restart: Kill python processes and run `start.bat`

**Frontend connection issues?**
- Verify backend is running on port 8000
- Check browser console for CORS errors

---

**Status**: ✅ System operational with rule-based detection
**Model Training**: Ready to start (optional enhancement)
