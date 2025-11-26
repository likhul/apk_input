import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";

// --- KONFIGURASI FIREBASE (Harus sama dengan script.js) ---
const firebaseConfig = {
    apiKey: "AIzaSyCF6gRsgG9kOSrwAQ4d2mjKKjcwlHZOaR0",
    authDomain: "aplikasinilai-aad97.firebaseapp.com",
    projectId: "aplikasinilai-aad97",
    storageBucket: "aplikasinilai-aad97.firebasestorage.app",
    messagingSenderId: "318909411906",
    appId: "1:318909411906:web:5b8676aef70f1479e973db",
    measurementId: "G-R3PNPTY449"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// --- CEK STATUS LOGIN ---
// Jika user sudah login, langsung lempar ke dashboard (index.html)
onAuthStateChanged(auth, (user) => {
    if (user) {
        window.location.href = "index.html";
    }
});

// --- LOGIKA FORM LOGIN ---
const loginForm = document.getElementById('form-login');
const btnLogin = document.getElementById('btn-login');
const loginMessage = document.getElementById('login-message');

if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        // Efek Loading
        btnLogin.disabled = true;
        btnLogin.innerHTML = 'Memuat...';
        loginMessage.innerText = "";

        signInWithEmailAndPassword(auth, email, password)
            .then((userCredential) => {
                // Sukses
                loginMessage.style.color = "#388E3C"; // Hijau
                loginMessage.innerText = "Login berhasil! Mengalihkan...";
                // Redirect otomatis terjadi karena onAuthStateChanged di atas
            })
            .catch((error) => {
                // Gagal
                console.error(error);
                btnLogin.disabled = false;
                btnLogin.innerHTML = 'Masuk Dashboard <span class="material-icons-sharp" style="font-size:18px; margin-left:5px;">arrow_forward</span>';
                loginMessage.style.color = "#D32F2F"; // Merah
                
                if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
                    loginMessage.innerText = "Email atau password salah.";
                } else if (error.code === 'auth/too-many-requests') {
                    loginMessage.innerText = "Terlalu banyak percobaan. Coba lagi nanti.";
                } else {
                    loginMessage.innerText = "Gagal login: " + error.message;
                }
            });
    });
}

// --- LOGIKA MODAL HUBUNGI ADMIN ---
const btnContact = document.getElementById('btn-contact-admin');
const contactModal = document.getElementById('contact-modal');
const btnCloseContact = document.getElementById('btn-close-contact');

// Buka Modal
if (btnContact) {
    btnContact.addEventListener('click', (e) => {
        e.preventDefault();
        contactModal.classList.add('show');
    });
}

// Tutup Modal (Tombol)
if (btnCloseContact) {
    btnCloseContact.addEventListener('click', () => {
        contactModal.classList.remove('show');
    });
}

// Tutup Modal (Klik di luar)
window.addEventListener('click', (e) => {
    if (e.target === contactModal) {
        contactModal.classList.remove('show');
    }
});