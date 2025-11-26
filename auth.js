// --- Updated Auth Page Functionality (Using PHP API) ---

document.addEventListener('DOMContentLoaded', async function() {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    const showSignupLink = document.getElementById('showSignup');
    const showLoginLink = document.getElementById('showLogin');

    // 1. Check authentication status via API
    const authCheck = await fetch('api/auth.php?action=check').then(res => res.json()).catch(() => ({ok: false}));
    
    if (authCheck.ok && authCheck.is_authenticated) {
        // Store minimal user data in localStorage temporarily (or a global JS object)
        localStorage.setItem('currentUser', JSON.stringify({id: authCheck.user_id, name: authCheck.name}));
        window.location.href = 'dashboard.html';
        return;
    }
    // Remove temporary data if check fails
    localStorage.removeItem('currentUser');


    // Toggle between login and signup forms (UI remains the same)
    showSignupLink.addEventListener('click', function(e) {
        e.preventDefault();
        loginForm.classList.add('hidden');
        signupForm.classList.remove('hidden');
    });

    showLoginLink.addEventListener('click', function(e) {
        e.preventDefault();
        signupForm.classList.add('hidden');
        loginForm.classList.remove('hidden');
    });

    
    // Helper function for robust API response handling
    const handleApiResponse = (res) => {
        if (!res.ok) {
            // Server returned 4xx or 5xx status code
            return res.json().then(errorData => {
                // Throw the specific error message from PHP's JSON response
                throw new Error(errorData.error || `Server returned status ${res.status}.`);
            }).catch(err => {
                // If JSON parsing fails (e.g., PHP Fatal Error), provide a useful message
                if (err.name === 'SyntaxError') {
                    throw new Error(`Server status ${res.status}. Check PHP error logs for fatal error.`);
                }
                throw err; // Re-throw network errors
            });
        }
        return res.json();
    };


    // 2. Handle Login (API Call)
    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;

        fetch('api/auth.php', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ action: 'login', email: email, password: password })
        })
        .then(handleApiResponse) // Use robust handler
        .then(data => {
            if (data.ok) {
                // Store user ID and name received from the server (DB data)
                localStorage.setItem('currentUser', JSON.stringify({id: data.user_id, name: data.name}));
                window.location.href = 'dashboard.html';
            } else {
                // This block should rarely run with robust error handling, but is kept for safety
                alert(`Login failed: ${data.error}`);
            }
        })
        .catch(error => {
            // This catch block now displays the specific error message
            alert(`Login failed: ${error.message || 'An unexpected network error occurred.'}`);
            console.error(error);
        });
    });

    // 3. Handle Signup (API Call)
    signupForm.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const name = document.getElementById('signupName').value;
        const email = document.getElementById('signupEmail').value;
        const password = document.getElementById('signupPassword').value;
        const confirmPassword = document.getElementById('signupConfirmPassword').value;

        if (password !== confirmPassword) {
            alert('Passwords do not match!');
            return;
        }
        if (password.length < 6) {
            alert('Password must be at least 6 characters long!');
            return;
        }

        fetch('api/auth.php', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ action: 'register', name: name, email: email, password: password })
        })
        .then(handleApiResponse) // Use robust handler
        .then(data => {
            if (data.ok) {
                 // Auto-login (server handles session), store user data
                localStorage.setItem('currentUser', JSON.stringify({id: data.user_id, name: data.name}));
                alert('Account created successfully! Welcome to StudyHub!');
                window.location.href = 'dashboard.html';
            } else {
                alert(`Signup failed: ${data.error}`);
            }
        })
        .catch(error => {
             // This catch block now displays the specific error message
             alert(`Signup failed: ${error.message || 'An unexpected network error occurred.'}`);
             console.error(error);
        });
    });
});