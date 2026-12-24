/* Reset password page (the link in the reset e-mail opens this) */
(function () {
  const A = window.TWG_API, $ = (s) => document.querySelector(s);
  const token = new URLSearchParams(location.search).get('token') || '';
  const box = $('#rpRoot');
  if (!token) {
    box.innerHTML = '<div class="empty-state"><i class="fas fa-link-slash"></i><h3>Link not valid</h3><p>Open the link from your email again, or request a new one from the sign-in form (“Forgot password?”).</p><a class="btn btn-primary" href="/#account">Go to sign in</a></div>';
    return;
  }
  $('#rpForm').onsubmit = async (e) => {
    e.preventDefault();
    const p1 = $('#rpPw').value, p2 = $('#rpPw2').value, err = $('#rpErr'), go = $('#rpGo'); err.textContent = '';
    if (p1.length < 6) return (err.textContent = 'Password must be at least 6 characters');
    if (p1 !== p2) return (err.textContent = 'The two passwords do not match');
    go.disabled = true; go.textContent = 'Saving…';
    try {
      await A.resetPassword(token, p1);
      A.logout(); ['userData', 'isLoggedIn'].forEach((k) => localStorage.removeItem(k));
      box.innerHTML = '<div class="ck-done"><div class="ck-tick"><i class="fas fa-check"></i></div><h3>Password changed</h3><p>You can now sign in with your new password.</p><div class="ck-actions"><a class="ck-submit" style="display:block;text-align:center" href="/#account">Sign in</a></div></div>';
    } catch (x) { err.textContent = x.message; go.disabled = false; go.textContent = 'Save new password'; }
  };
})();
