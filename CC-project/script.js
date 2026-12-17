import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Public project values from Supabase. Keep Row Level Security enabled; never put a secret key here.
const SUPABASE_URL = 'https://etmswqncmbblcrcosqkp.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_MoYNU9hAe4ZS2zpE0G2ZXA_9hk3Mg_a';
const STORAGE_BUCKET = 'user-files';
const APP_STORAGE_LIMIT = 1024 ** 3; // Supabase Free currently includes 1 GB.

const authContainer = document.getElementById('auth-container');
const appContainer = document.getElementById('app-container');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const uploadBtn = document.getElementById('upload-btn');
const fileInput = document.getElementById('file-input');
const filesList = document.getElementById('files-list');
const searchInput = document.getElementById('search-input');
const logoutBtn = document.getElementById('logout-btn');
const userEmailDisplay = document.getElementById('user-email');
const loginCard = document.querySelector('.auth-card:not(#signup-card)');
const signupCard = document.getElementById('signup-card');
const setupNotice = document.getElementById('setup-notice');

let supabase;
let currentUser = null;
let filesData = [];
const isConfigured = SUPABASE_URL.startsWith('https://') && !SUPABASE_ANON_KEY.startsWith('YOUR_');
if (isConfigured) supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function showMessage(message) {
    window.alert(message);
}

function updateStorageUsage() {
    const used = filesData.reduce((total, file) => total + (Number(file.size) || 0), 0);
    const percentage = Math.min(100, (used / APP_STORAGE_LIMIT) * 100);
    document.getElementById('used-storage').textContent = formatFileSize(used);
    const progress = document.getElementById('storage-progress');
    progress.style.width = `${percentage}%`;
    progress.parentElement.setAttribute('aria-valuenow', String(Math.round(percentage)));
}

function friendlyError(error) {
    return error?.message || 'An unexpected error occurred.';
}

document.getElementById('show-signup').addEventListener('click', (event) => {
    event.preventDefault();
    loginCard.classList.add('hidden');
    signupCard.classList.remove('hidden');
});

document.getElementById('show-login').addEventListener('click', (event) => {
    event.preventDefault();
    signupCard.classList.add('hidden');
    loginCard.classList.remove('hidden');
});

loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    try {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        loginForm.reset();
    } catch (error) {
        showMessage(`Login failed: ${friendlyError(error)}`);
    }
});

signupForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    try {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        signupForm.reset();
        showMessage('Account created. Check your email if confirmation is enabled, then sign in.');
    } catch (error) {
        showMessage(`Signup failed: ${friendlyError(error)}`);
    }
});

logoutBtn.addEventListener('click', async () => {
    const { error } = await supabase.auth.signOut();
    if (error) showMessage(`Logout failed: ${friendlyError(error)}`);
});

if (supabase) {
    supabase.auth.onAuthStateChange((_event, session) => {
        currentUser = session?.user || null;
        if (!currentUser) {
            filesData = [];
            authContainer.classList.remove('hidden');
            appContainer.classList.add('hidden');
            return;
        }

        searchInput.value = '';
        authContainer.classList.add('hidden');
        appContainer.classList.remove('hidden');
        userEmailDisplay.textContent = currentUser.email || 'Signed in';
        // Defer to avoid making Supabase calls inside its auth state callback.
        setTimeout(() => loadFiles(), 0);
    });
}

uploadBtn.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file || !currentUser) return;
    if (file.size > APP_STORAGE_LIMIT) {
        showMessage('This file exceeds the app limit of 1 GB.');
        fileInput.value = '';
        return;
    }

    uploadBtn.disabled = true;
    uploadBtn.textContent = 'Uploading...';
    const storagePath = `${currentUser.id}/${crypto.randomUUID()}`;
    try {
        const { error: uploadError } = await supabase.storage.from(STORAGE_BUCKET).upload(storagePath, file, {
            contentType: file.type || 'application/octet-stream',
            upsert: false
        });
        if (uploadError) throw uploadError;

        const { error: metadataError } = await supabase.from('files').insert({
            user_id: currentUser.id,
            name: file.name,
            size: file.size,
            type: file.type || 'application/octet-stream',
            storage_path: storagePath,
            uploaded_at: new Date().toISOString()
        });
        if (metadataError) {
            await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
            throw metadataError;
        }

        await loadFiles();
        showMessage('File uploaded successfully!');
    } catch (error) {
        console.error('Upload error:', error);
        showMessage(`Upload failed: ${friendlyError(error)}`);
    } finally {
        uploadBtn.disabled = false;
        uploadBtn.innerHTML = '<span class="material-icons">add</span> New Upload';
        fileInput.value = '';
    }
});

async function loadFiles() {
    if (!currentUser) return;
    filesList.innerHTML = '<div class="loading-message">Loading files...</div>';
    const { data, error } = await supabase.from('files')
        .select('id,name,size,type,storage_path,uploaded_at')
        .eq('user_id', currentUser.id)
        .order('uploaded_at', { ascending: false });

    if (error) {
        console.error('Load files error:', error);
        filesData = [];
        updateStorageUsage();
        filesList.textContent = `Could not load files: ${friendlyError(error)}`;
        return;
    }

    filesData = data || [];
    updateStorageUsage();
    filesList.innerHTML = '';
    if (filesData.length === 0) {
        filesList.innerHTML = '<div class="no-files">No files uploaded yet. Click "New Upload" to add files!</div>';
        return;
    }
    filesData.forEach(renderFileItem);
}

function renderFileItem(file) {
    const row = document.createElement('div');
    row.className = 'file-item';
    const nameCell = document.createElement('div');
    nameCell.className = 'file-name';
    const icon = document.createElement('span');
    icon.className = 'material-icons file-icon';
    icon.textContent = 'insert_drive_file';
    const name = document.createElement('span');
    name.textContent = file.name || 'Unnamed file';
    nameCell.append(icon, name);

    const sizeCell = document.createElement('div');
    sizeCell.className = 'file-size';
    sizeCell.textContent = formatFileSize(Number(file.size) || 0);
    const dateCell = document.createElement('div');
    dateCell.className = 'file-date';
    const date = new Date(file.uploaded_at);
    dateCell.textContent = Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleDateString();

    const actions = document.createElement('div');
    actions.className = 'file-actions';
    const download = document.createElement('button');
    download.type = 'button';
    download.className = 'btn-small btn-download';
    download.textContent = 'Download';
    download.addEventListener('click', () => downloadFile(file));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn-small btn-delete';
    remove.textContent = 'Delete';
    remove.addEventListener('click', () => deleteFile(file));
    actions.append(download, remove);
    row.append(nameCell, sizeCell, dateCell, actions);
    filesList.append(row);
}

function formatFileSize(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${Math.round((bytes / 1024 ** index) * 100) / 100} ${units[index]}`;
}

async function downloadFile(file) {
    const { data, error } = await supabase.storage.from(STORAGE_BUCKET).download(file.storage_path);
    if (error) {
        showMessage(`Download failed: ${friendlyError(error)}`);
        return;
    }
    const objectUrl = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = file.name || 'download';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

async function deleteFile(file) {
    if (!window.confirm('Are you sure you want to delete this file?')) return;
    const { error: storageError } = await supabase.storage.from(STORAGE_BUCKET).remove([file.storage_path]);
    if (storageError) {
        showMessage(`Delete failed: ${friendlyError(storageError)}`);
        return;
    }
    const { error: metadataError } = await supabase.from('files').delete().eq('id', file.id).eq('user_id', currentUser.id);
    if (metadataError) {
        showMessage(`The file was removed, but its list entry could not be deleted: ${friendlyError(metadataError)}`);
        return;
    }
    await loadFiles();
}

searchInput.addEventListener('input', () => {
    const term = searchInput.value.trim().toLowerCase();
    const filtered = filesData.filter(file => file.name.toLowerCase().includes(term));
    filesList.innerHTML = '';
    if (filtered.length === 0) {
        filesList.innerHTML = '<div class="no-files">No files match your search.</div>';
        return;
    }
    filtered.forEach(renderFileItem);
});

if (!isConfigured) {
    setupNotice.hidden = false;
    loginForm.querySelector('button').disabled = true;
    signupForm.querySelector('button').disabled = true;
}
