/**
 * Login page script for Frisk Extension
 */

const API_BASE_URL = 'http://localhost:8000';

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const loginBtn = document.getElementById('login-btn');
  const errorContainer = document.getElementById('error-container');
  const successContainer = document.getElementById('success-container');
  
  // Clear messages
  errorContainer.innerHTML = '';
  successContainer.innerHTML = '';
  
  // Disable button
  loginBtn.disabled = true;
  loginBtn.textContent = 'Logging in...';
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Login failed');
    }
    
    const data = await response.json();
    
    // Store tokens in extension storage
    await chrome.storage.local.set({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      user_email: email
    });
    
    // Show success
    successContainer.innerHTML = '<div class="success-message">Login successful! Redirecting...</div>';
    
    // Redirect to popup after short delay
    setTimeout(() => {
      window.location.href = 'popup.html';
    }, 1000);
    
  } catch (error) {
    errorContainer.innerHTML = `<div class="error-message">${error.message}</div>`;
    loginBtn.disabled = false;
    loginBtn.textContent = 'Login';
  }
});
