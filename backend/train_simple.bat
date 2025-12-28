@echo off
echo ========================================
echo Frisk Phishing Detection
echo Simple Training (No Quantization)
echo ========================================
echo.
echo Starting fine-tuning...
echo This will take a while on CPU
echo.

python training\finetune_gemma.py --sample-size 5000

echo.
echo Training complete!
pause
