import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { 
    getFirestore, collection, addDoc, onSnapshot, Timestamp, doc, deleteDoc, updateDoc, getDocs, query, orderBy, limit, where 
} from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";

// --- 1. KONFIGURASI FIREBASE ---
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
const db = getFirestore(app);
const auth = getAuth(app);

// --- 2. CEK LOGIN ---
onAuthStateChanged(auth, (user) => {
    if (!user && !window.location.pathname.includes("login.html")) {
        window.location.href = "login.html";
    }
});

// --- 3. STATE & VARIABEL GLOBAL ---
const colRefNilai = collection(db, "nilai_mahasiswa");
const colRefMahasiswa = collection(db, "mahasiswa");
const colRefDosen = collection(db, "dosen");
const colRefMatkul = collection(db, "matakuliah");

let currentEditingId = null;
let currentEditingCollection = null;
const PAGE_SIZE = 5;

let state = {
    nilai: { allData: [], currentPage: 1, filter: '' },
    mahasiswa: { allData: [], currentPage: 1, filter: '' },
    dosen: { allData: [], currentPage: 1, filter: '' },
    matakuliah: { allData: [], currentPage: 1, filter: '' }
};

// --- 4. REFERENSI ELEMENT DOM ---
const inputsNilai = {
    hadir: document.getElementById('n-hadir'),
    tugas: document.getElementById('n-tugas'),
    uts: document.getElementById('n-uts'),
    uas: document.getElementById('n-uas'),
    akhir: document.getElementById('n-akhir')
};

const selectMahasiswa = document.getElementById('nilai-nim-select');
const selectMatkul = document.getElementById('nilai-matkul-select');

// ============================================================
//   LOGIKA 1: PERHITUNGAN NILAI (ANTI UNDEFINED)
// ============================================================
function hitungKriteria(nilai) {
    let n = Number(nilai);
    if (n >= 85) return { huruf: "A", bobot: "4.00" };
    if (n >= 80) return { huruf: "A-", bobot: "3.70" };
    if (n >= 75) return { huruf: "B+", bobot: "3.30" };
    if (n >= 70) return { huruf: "B", bobot: "3.00" };
    if (n >= 65) return { huruf: "B-", bobot: "2.70" };
    if (n >= 60) return { huruf: "C+", bobot: "2.30" };
    if (n >= 55) return { huruf: "C", bobot: "2.00" };
    if (n >= 40) return { huruf: "D", bobot: "1.00" };
    return { huruf: "E", bobot: "0.00" };
}

function kalkulasiOtomatis() {
    if(!inputsNilai.hadir || !inputsNilai.tugas || !inputsNilai.uts || !inputsNilai.uas || !inputsNilai.akhir) return;

    const getVal = (el) => {
        let v = Number(el.value);
        if (v > 100) { v = 100; el.value = 100; }
        if (v < 0) { v = 0; el.value = 0; }
        return v;
    };

    // Rumus Baru: Hadir 10% + Tugas 30% + UTS 30% + UAS 30%
    const total = (getVal(inputsNilai.hadir) * 0.10) + 
                  (getVal(inputsNilai.tugas) * 0.30) + 
                  (getVal(inputsNilai.uts) * 0.30) + 
                  (getVal(inputsNilai.uas) * 0.30);
    
    const kriteria = hitungKriteria(total);

    inputsNilai.akhir.value = `${total.toFixed(2)} (${kriteria.huruf})`;
    // Simpan data mentah di dataset
    inputsNilai.akhir.dataset.total = total.toFixed(2);
    inputsNilai.akhir.dataset.bobot = kriteria.bobot;
    inputsNilai.akhir.dataset.huruf = kriteria.huruf;
}

// Pasang Event Listener
['hadir', 'tugas', 'uts', 'uas'].forEach(k => {
    if(inputsNilai[k]) {
        inputsNilai[k].addEventListener('input', kalkulasiOtomatis);
    }
});


// ============================================================
//   LOGIKA 2: CRUD (FULL EXPLICIT)
// ============================================================

// --- A. SUBMIT NILAI ---
const formNilai = document.getElementById('form-nilai');
if(formNilai) {
    formNilai.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-nilai');
        btn.disabled = true; btn.innerText = "Menyimpan...";

        if(selectMahasiswa.value === "" || selectMatkul.value === "") {
            alert("Harap pilih Mahasiswa dan Mata Kuliah!");
            btn.disabled = false; btn.innerText = "Simpan Nilai";
            return;
        }

        const optMhs = selectMahasiswa.options[selectMahasiswa.selectedIndex];
        const optMk = selectMatkul.options[selectMatkul.selectedIndex];

        // Hitung Ulang Manual agar Aman
        const h = Number(inputsNilai.hadir.value);
        const t = Number(inputsNilai.tugas.value);
        const uts = Number(inputsNilai.uts.value);
        const uas = Number(inputsNilai.uas.value);
        const total = (h * 0.10) + (t * 0.30) + (uts * 0.30) + (uas * 0.30);
        const kriteria = hitungKriteria(total);

        const data = {
            nim: selectMahasiswa.value,
            nama_mhs: optMhs.getAttribute('data-nama'),
            kode_mk: selectMatkul.value,
            nama_mk: optMk.getAttribute('data-nama'),
            sks: optMk.getAttribute('data-sks'),
            
            hadir: h,
            tugas: t,
            uts: uts,
            uas: uas,
            
            akhir: Number(total.toFixed(2)),
            huruf_mutu: kriteria.huruf,
            bobot: kriteria.bobot,
            waktu_input: Timestamp.now()
        };

        await processSave(colRefNilai, 'nilai_mahasiswa', data, "Nilai");
        btn.disabled = false; btn.innerText = "Simpan Nilai";
    });
}

// --- B. SUBMIT MAHASISWA ---
const formMhs = document.getElementById('form-mahasiswa');
if(formMhs) {
    formMhs.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = {
            nim: document.getElementById('mhs-nim').value,
            nama: document.getElementById('mhs-nama').value,
            jurusan: document.getElementById('mhs-jurusan').value,
            angkatan: Number(document.getElementById('mhs-angkatan').value),
            waktu_input: Timestamp.now()
        };
        await processSave(colRefMahasiswa, 'mahasiswa', data, 'Mahasiswa');
    });
}

// --- C. SUBMIT DOSEN ---
const formDosen = document.getElementById('form-dosen');
if(formDosen) {
    formDosen.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = {
            nidn: document.getElementById('dosen-nidn').value,
            nama: document.getElementById('dosen-nama').value,
            keahlian: document.getElementById('dosen-keahlian').value,
            waktu_input: Timestamp.now()
        };
        await processSave(colRefDosen, 'dosen', data, 'Dosen');
    });
}

// --- D. SUBMIT MATKUL ---
const formMatkul = document.getElementById('form-matkul');
if(formMatkul) {
    formMatkul.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = {
            kode_mk: document.getElementById('matkul-kode').value,
            nama_mk: document.getElementById('matkul-nama').value,
            sks: Number(document.getElementById('matkul-sks').value),
            waktu_input: Timestamp.now()
        };
        await processSave(colRefMatkul, 'matakuliah', data, 'Mata Kuliah');
    });
}

async function processSave(colRef, colName, data, label) {
    try {
        if (currentEditingId && currentEditingCollection === colName) {
            await updateDoc(doc(db, colName, currentEditingId), data);
            alert("Update Berhasil!");
        } else {
            await addDoc(colRef, data);
            alert("Simpan Berhasil!");
        }
        resetAllForms();
        if(colName === 'mahasiswa' || colName === 'matakuliah') loadDropdowns();
    } catch (error) {
        console.error(error);
        alert("Gagal menyimpan.");
    }
}

window.hapusData = async (colName, id) => {
    if(confirm("Yakin hapus data ini?")) {
        try {
            await deleteDoc(doc(db, colName, id));
            alert("Data dihapus.");
        } catch (error) {
            console.error(error);
            alert("Gagal menghapus.");
        }
    }
};

// ============================================================
//   LOGIKA 3: RENDER TABEL (SATU PER SATU)
// ============================================================

function renderTable(type, bodyId) {
    const s = state[type];
    const tbody = document.getElementById(bodyId);
    if (!tbody) return;

    let data = s.allData.filter(d => {
        if(!s.filter) return true;
        return JSON.stringify(d).toLowerCase().includes(s.filter);
    });
    data.sort((a,b) => b.waktu_input - a.waktu_input);
    
    const start = (s.currentPage - 1) * PAGE_SIZE;
    const paginated = data.slice(start, start + PAGE_SIZE);

    tbody.innerHTML = paginated.length ? '' : '<tr><td colspan="11" style="text-align:center">Data Kosong</td></tr>';

    paginated.forEach((item, idx) => {
        const no = start + idx + 1;
        const json = JSON.stringify(item).replace(/"/g, "&quot;");

        let rowHtml = '';
        if(type === 'nilai') {
            let tampilHuruf = item.huruf_mutu;
            if(!tampilHuruf || tampilHuruf === 'undefined') {
                tampilHuruf = hitungKriteria(item.akhir).huruf;
            }
            rowHtml = `
                <td>${no}</td>
                <td><b>${item.nama_mhs}</b><br><small>${item.nim}</small></td>
                <td>${item.nama_mk}</td>
                <td>${item.sks}</td>
                <td>${item.hadir}</td>
                <td>${item.tugas}</td>
                <td>${item.uts}</td>
                <td>${item.uas}</td>
                <td><b>${item.akhir} (${tampilHuruf})</b></td>
                <td>${item.bobot}</td>
            `;
        } else if (type === 'mahasiswa') {
            rowHtml = `<td>${item.nim}</td><td>${item.nama}</td><td>${item.jurusan}</td><td>${item.angkatan}</td>`;
        } else if (type === 'dosen') {
            rowHtml = `<td>${item.nidn}</td><td>${item.nama}</td><td>${item.keahlian}</td>`;
        } else if (type === 'matakuliah') {
            rowHtml = `<td>${item.kode_mk}</td><td>${item.nama_mk}</td><td>${item.sks}</td>`;
        }

        tbody.innerHTML += `
            <tr>
                ${rowHtml}
                <td class="kolom-aksi">
                    <button class="btn-aksi btn-edit" data-col="${type === 'nilai' ? 'nilai_mahasiswa' : type}" data-id="${item.id}" data-json="${json}">Edit</button>
                    <button class="btn-aksi btn-delete" onclick="hapusData('${type === 'nilai' ? 'nilai_mahasiswa' : type}', '${item.id}')">Hapus</button>
                </td>
            </tr>
        `;
    });
    
    const pageContainer = document.getElementById(`pagination-${type}`);
    if(pageContainer) {
        const totalPages = Math.ceil(data.length / PAGE_SIZE) || 1;
        pageContainer.innerHTML = `
            <button onclick="changePage('${type}', -1)" ${s.currentPage===1?'disabled':''}>Prev</button>
            <span style="margin:0 10px;">${s.currentPage} / ${totalPages}</span>
            <button onclick="changePage('${type}', 1)" ${s.currentPage>=totalPages?'disabled':''}>Next</button>
        `;
    }
}

window.changePage = (type, dir) => {
    state[type].currentPage += dir;
    if(type==='nilai') renderTable('nilai', 'data-tabel-nilai');
    if(type==='mahasiswa') renderTable('mahasiswa', 'data-tabel-mahasiswa');
    if(type==='dosen') renderTable('dosen', 'data-tabel-dosen');
    if(type==='matakuliah') renderTable('matakuliah', 'data-tabel-matkul');
}

// ============================================================
//   LOGIKA 4: FILL FORM
// ============================================================

function fillForm(col, id, data) {
    resetAllForms();
    currentEditingId = id;
    currentEditingCollection = col;

    document.querySelectorAll('.page-content').forEach(p => p.classList.remove('active-page'));
    const mapPage = { 'nilai_mahasiswa': 'page-input-nilai', 'mahasiswa': 'page-mahasiswa', 'dosen': 'page-dosen', 'matakuliah': 'page-matkul' };
    const targetPage = document.getElementById(mapPage[col]);
    if(targetPage) targetPage.classList.add('active-page');

    if (col === 'nilai_mahasiswa') {
        if(selectMahasiswa) selectMahasiswa.value = data.nim; 
        if(selectMatkul) selectMatkul.value = data.kode_mk;
        inputsNilai.hadir.value = data.hadir;
        inputsNilai.tugas.value = data.tugas;
        inputsNilai.uts.value = data.uts;
        inputsNilai.uas.value = data.uas;
        kalkulasiOtomatis();
        document.getElementById('btn-submit-nilai').innerText = "Update Data";
        document.getElementById('btn-cancel-nilai').style.display = 'inline-block';
    } 
    else {
        const prefix = col === 'mahasiswa' ? 'mhs' : col === 'dosen' ? 'dosen' : 'matkul';
        for (const [key, value] of Object.entries(data)) {
            let el = document.getElementById(`${prefix}-${key}`);
            if(!el && col === 'matakuliah' && key === 'kode_mk') el = document.getElementById('matkul-kode');
            if(!el && col === 'matakuliah' && key === 'nama_mk') el = document.getElementById('matkul-nama');
            if(el) el.value = value;
        }
        const btn = document.getElementById(`btn-submit-${prefix}`);
        const btnCancel = document.getElementById(`btn-cancel-${prefix}`);
        if(btn) btn.innerText = "Update";
        if(btnCancel) btnCancel.style.display = 'inline-block';
    }
}

function resetAllForms() {
    currentEditingId = null;
    document.querySelectorAll('form').forEach(f => f.reset());
    document.querySelectorAll('.btn-cancel').forEach(b => b.style.display = 'none');
    document.querySelectorAll('button[type="submit"]').forEach(b => { 
        b.innerText = "Simpan"; b.disabled = false; 
    });
    if(inputsNilai.akhir) inputsNilai.akhir.value = "0.00";
}

// ============================================================
//   INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    document.body.addEventListener('click', e => {
        const btn = e.target.closest('.btn-edit');
        if(btn) {
            const raw = btn.dataset.json;
            if(raw) {
                const data = JSON.parse(raw.replace(/&quot;/g, '"'));
                fillForm(btn.dataset.col, btn.dataset.id, data);
            }
        }
    });

    document.querySelectorAll('.nav-link').forEach(l => l.addEventListener('click', e => {
        if(l.id === 'btn-logout') { 
            if(confirm('Keluar?')) signOut(auth); 
            return; 
        }
        e.preventDefault();
        const pageId = l.dataset.page;
        if(!pageId) return;
        document.querySelectorAll('.page-content').forEach(p => p.classList.remove('active-page'));
        const pageEl = document.getElementById(pageId);
        if(pageEl) pageEl.classList.add('active-page');
        document.querySelectorAll('.nav-link').forEach(n => n.classList.remove('active'));
        l.classList.add('active');
        resetAllForms();
    }));

    document.querySelectorAll('.btn-cancel').forEach(b => b.addEventListener('click', resetAllForms));

    ['nilai', 'mahasiswa', 'dosen', 'matkul'].forEach(k => {
        const el = document.getElementById(`search-${k}`);
        if(el) el.addEventListener('keyup', e => { 
            state[k].filter = e.target.value.toLowerCase();
            state[k].currentPage = 1; 
            renderTable(k, `data-tabel-${k}`);
        });
    });

    onSnapshot(colRefNilai, s => { state.nilai.allData = s.docs.map(d => ({...d.data(), id:d.id})); renderTable('nilai', 'data-tabel-nilai'); updateActivityList(s); });
    onSnapshot(colRefMahasiswa, s => { state.mahasiswa.allData = s.docs.map(d => ({...d.data(), id:d.id})); document.getElementById('stat-total-mahasiswa').innerText = s.size; renderTable('mahasiswa', 'data-tabel-mahasiswa'); loadDropdowns(); });
    onSnapshot(colRefDosen, s => { state.dosen.allData = s.docs.map(d => ({...d.data(), id:d.id})); document.getElementById('stat-total-dosen').innerText = s.size; renderTable('dosen', 'data-tabel-dosen'); });
    onSnapshot(colRefMatkul, s => { state.matakuliah.allData = s.docs.map(d => ({...d.data(), id:d.id})); document.getElementById('stat-total-matkul').innerText = s.size; renderTable('matakuliah', 'data-tabel-matkul'); loadDropdowns(); });
});

async function loadDropdowns() {
    const selMhs = document.getElementById('nilai-nim-select');
    const selMk = document.getElementById('nilai-matkul-select');
    
    if(selMhs) {
        const snap = await getDocs(colRefMahasiswa);
        selMhs.innerHTML = '<option value="">-- Pilih Mahasiswa --</option>';
        snap.forEach(d => selMhs.innerHTML += `<option value="${d.data().nim}" data-nama="${d.data().nama}">${d.data().nim} - ${d.data().nama}</option>`);
    }
    if(selMk) {
        const snap = await getDocs(colRefMatkul);
        selMk.innerHTML = '<option value="">-- Pilih Mata Kuliah --</option>';
        snap.forEach(d => selMk.innerHTML += `<option value="${d.data().kode_mk}" data-nama="${d.data().nama_mk}" data-sks="${d.data().sks}">${d.data().nama_mk}</option>`);
    }
}

function updateActivityList(snapshot) {
    const list = document.getElementById('list-aktivitas-terbaru');
    if(!list) return;
    list.innerHTML = snapshot.empty ? "<li>Belum ada aktivitas.</li>" : "";
    const recent = snapshot.docs.map(d => d.data()).sort((a,b)=>b.waktu_input-a.waktu_input).slice(0,5);
    recent.forEach(dt => {
        list.innerHTML += `<li style="padding:10px; border-bottom:1px solid #eee;"><strong>${dt.nama_mhs}</strong>: ${dt.akhir} (${dt.huruf_mutu})</li>`;
    });
}