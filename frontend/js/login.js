// If already logged in, skip straight to the right dashboard.
(function redirectIfLoggedIn() {
  const user = UserStore.get();
  const token = TokenStore.get();
  if (user && token) {
    window.location.href = user.role === 'admin' ? 'admin-dashboard.html' : 'teacher-dashboard.html';
  }
})();

const form = document.getElementById('loginForm');
const errorBox = document.getElementById('errorBox');
const submitBtn = document.getElementById('submitBtn');
const btnText = document.getElementById('btnText');

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove('hidden');
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  btnText.textContent = isLoading ? 'Signing in…' : 'Sign in';
  submitBtn.classList.toggle('opacity-70', isLoading);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBox.classList.add('hidden');
  setLoading(true);

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  try {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
    });

    TokenStore.set(data.token);
    UserStore.set(data.user);

    window.location.href = data.user.role === 'admin' ? 'admin-dashboard.html' : 'teacher-dashboard.html';
  } catch (err) {
    showError(err.message);
  } finally {
    setLoading(false);
  }
});
