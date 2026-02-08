// -----------------------------
// Debounce Helper
// -----------------------------
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// -----------------------------
// Element References
// -----------------------------
const usernameInput = document.getElementById("username");
const usernameFeedback = document.getElementById("username-feedback");

const emailInput = document.getElementById("email");
const emailFeedback = document.getElementById("email-feedback");

const createBtn = document.getElementById("create-btn");

// -----------------------------
// Validation State
// -----------------------------
let usernameTaken = false;
let emailTaken = false;

function updateButtonState() {
  createBtn.disabled = usernameTaken || emailTaken;
}

// -----------------------------
// Username Check
// -----------------------------
async function checkUsername(username) {
  if (!username) {
    usernameFeedback.style.display = "none";
    usernameTaken = false;
    updateButtonState();
    return;
  }

  try {
    const res = await fetch(`/api/check_username?username=${encodeURIComponent(username)}`);
    const data = await res.json();
    usernameTaken = data.exists;
    usernameFeedback.style.display = usernameTaken ? "block" : "none";
  } catch (err) {
    console.error("Username check failed:", err);
    usernameTaken = false;
  }

  updateButtonState();
}

// -----------------------------
// Email Check
// -----------------------------
async function checkEmail(email) {
  if (!email) {
    emailFeedback.style.display = "none";
    emailTaken = false;
    updateButtonState();
    return;
  }

  try {
    const res = await fetch(`/api/check_email?email=${encodeURIComponent(email)}`);
    const data = await res.json();
    emailTaken = data.exists;
    emailFeedback.style.display = emailTaken ? "block" : "none";
  } catch (err) {
    console.error("Email check failed:", err);
    emailTaken = false;
  }

  updateButtonState();
}

// -----------------------------
// Event Binding
// -----------------------------
if (usernameInput) {
  usernameInput.addEventListener(
    "input",
    debounce(e => checkUsername(e.target.value.trim()), 300)
  );
}

if (emailInput) {
  emailInput.addEventListener(
    "input",
    debounce(e => checkEmail(e.target.value.trim()), 300)
  );
}
