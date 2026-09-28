// L'app per computer: il bundle web in `out/` più le poche cose che il
// telefono fa col sistema operativo. Lato pagina: `src/lib/desktop.ts`.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::Engine;

// --- Archivio protetto: Credential Manager di Windows (Portachiavi su Mac) ---
// Ci vanno le chiavi E2EE, come nel Portachiavi dell'iPhone
// (`src/lib/secure-store.ts`). ⚠️ Windows accetta al massimo 2560 byte per
// voce e la chiave RSA ne occupa ~2400: si spezza in pezzi da 1000, e la voce
// principale dice quanti sono.
const CHUNK: usize = 1000;
const USER: &str = "budgetbase";

fn entry(name: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(name, USER).map_err(|e| e.to_string())
}

fn chunk_name(server: &str, i: usize) -> String {
    format!("{server}#{i}")
}

fn chunk_count(server: &str) -> Option<usize> {
    let raw = entry(server).ok()?.get_password().ok()?;
    raw.parse().ok()
}

#[tauri::command]
fn secret_delete(server: String) -> Result<(), String> {
    if let Some(n) = chunk_count(&server) {
        for i in 0..n {
            let _ = entry(&chunk_name(&server, i))?.delete_credential();
        }
    }
    let _ = entry(&server)?.delete_credential();
    Ok(())
}

#[tauri::command]
fn secret_set(server: String, secret: String) -> Result<(), String> {
    secret_delete(server.clone())?;
    let bytes = secret.as_bytes();
    let parts: Vec<&[u8]> = bytes.chunks(CHUNK).collect();
    for (i, part) in parts.iter().enumerate() {
        let text = std::str::from_utf8(part).map_err(|e| e.to_string())?;
        entry(&chunk_name(&server, i))?
            .set_password(text)
            .map_err(|e| e.to_string())?;
    }
    entry(&server)?
        .set_password(&parts.len().to_string())
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn secret_get(server: String) -> Result<Option<String>, String> {
    let Some(n) = chunk_count(&server) else {
        return Ok(None);
    };
    let mut out = String::new();
    for i in 0..n {
        match entry(&chunk_name(&server, i))?.get_password() {
            Ok(part) => out.push_str(&part),
            Err(_) => return Ok(None),
        }
    }
    Ok(Some(out))
}

// --- File: la finestra «Salva con nome» per gli export Excel ---
#[tauri::command]
async fn save_file(name: String, base64: String) -> Result<bool, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64)
        .map_err(|e| e.to_string())?;
    let Some(handle) = rfd::AsyncFileDialog::new().set_file_name(&name).save_file().await else {
        return Ok(false); // annullato
    };
    std::fs::write(handle.path(), bytes).map_err(|e| e.to_string())?;
    Ok(true)
}

// --- Link esterni: nel browser o nel programma di posta, mai nell'app ---
#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    if !(url.starts_with("https://") || url.starts_with("mailto:")) {
        return Err("indirizzo non ammesso".into());
    }
    open::that_detached(&url).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            secret_set,
            secret_get,
            secret_delete,
            save_file,
            open_external
        ])
        .run(tauri::generate_context!())
        .expect("BudgetBase non è partita");
}
