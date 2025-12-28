/**
 * Register page script for Frisk Extension
 */

const API_BASE_URL = 'http://localhost:8000';

document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const fullName = document.getElementById('fullName').value;
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirmPassword').value;
  const registerBtn = document.getElementById('register-btn');
  const errorContainer = document.getElementById('error-container');
  const successContainer = document.getElementById('success-container');
  
  // Clear messages
  errorContainer.innerHTML = '';
  successContainer.innerHTML = '';
  
  // Validation
  if (password !== confirmPassword) {
    errorContainer.innerHTML = '<div class="error-message">Passwords do not match</div>';
    return;
  }
  
  if (password.length < 8) {
    errorContainer.innerHTML = '<div class="error-message">Password must be at least 8 characters</div>';
    return;
  }
  
  // Disable button
  registerBtn.disabled = true;
  registerBtn.textContent = 'Creating Account...';
  
  try {
    // Register
    const registerResponse = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        password,
        full_name: fullName || null
      })
    });
    
    if (!registerResponse.ok) {
      const error = await registerResponse.json();
      throw new Error(error.detail || 'Registration failed');
    }
    
    // Auto-login after registration
    const loginResponse = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });
    
    if (!loginResponse.ok) {
      throw new Error('Registration successful but login failed. Please login manually.');
    }
    
    const data = await loginResponse.json();
    
    // Store tokens in extension storage
    await chrome.storage.local.set({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      user_email: email
    });
    
    // Show success
    successContainer.innerHTML = '<div class="success-message">Account created successfully! Redirecting...</div>';
    
    // Redirect to popup after short delay
    setTimeout(() => {
      window.location.href = 'popup.html';
    }, 1000);
    
  } catch (error) {
    errorContainer.innerHTML = `<div class="error-message">${error.message}</div>`;
    registerBtn.disabled = false;
    registerBtn.textContent = 'Create Account';
  }
});
