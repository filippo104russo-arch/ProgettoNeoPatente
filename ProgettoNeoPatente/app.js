const SUPABASE_URL = 'https://hnyuvknrxjxjuplzxjup.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhueXV2a25yeGp4anVwbHp4anVwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0OTk4OTgsImV4cCI6MjA5MzA3NTg5OH0.8_p3IRaPJ1Gbq_KMS_ttCljIcYCqOW4tgBEoxsCDtlg';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// NAVIGAZIONE TRA LE SEZIONI CORRETTA
function showPage(pageId, element) {
    // 1. Nasconde tutte le pagine forzando il display none e togliendo active
    document.querySelectorAll('.page').forEach(p => {
        p.style.display = 'none';
        p.classList.remove('active');
    });
    
    // 2. Rimuove il focus dai pulsanti della barra di navigazione
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    
    // 3. Mostra la pagina corretta impostando block e active
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.style.display = 'block';
        targetPage.classList.add('active');
    }
    
    // 4. Attiva il pulsante della barra menu
    if (element) element.classList.add('active');

    // Caricamenti dinamici originali in base alla pagina aperta
    if (pageId === 'pg-garage') mostraGarage();
    if (pageId === 'pg-rifornimento') caricaVeicoli(); 
    if (pageId === 'pg-documenti') mostraPatenteUtente();
    
    // Inizializzazione automatica del selettore veicoli anche nella pagina AI
    if (pageId === 'pg-cervello-ai') {
        // Chiama la funzione per caricare i veicoli nella tendina dell'AI se esiste nel tuo JS
        if (typeof caricaVeicoliAI === "function") caricaVeicoliAI();
    }
}

// ==========================================
// GESTIONE AUTENTICAZIONE (LOGIN & LOGOUT)
// ==========================================

async function gestisciAuth(azione) {
    const email = document.getElementById('auth-email').value;
    const password = document.getElementById('auth-password').value;

    if (!email || !password) return alert("Inserisci email e password!");

    try {
        if (azione === 'registrazione') {
            const { error } = await _supabase.auth.signUp({ email, password });
            if (error) throw error;
            alert("Registrazione completata! Effettua adesso l'accesso.");
        } else if (azione === 'login') {
            const { error } = await _supabase.auth.signInWithPassword({ email, password });
            if (error) throw error;
            
            alert("Accesso effettuato con successo!");
            controlloSessioneUtente(); // Aggiorna l'interfaccia e mostra l'app
        }
    } catch (err) {
        alert("Errore Autenticazione: " + err.message);
    }
}

async function logout() {
    await _supabase.auth.signOut();
    location.reload(); // Riavvia l'applicazione pulendo lo stato
}

// Controlla se l'utente è già loggato all'avvio o dopo il login
async function controlloSessioneUtente() {
    const { data: { session } } = await _supabase.auth.getSession();
    
    const pgAuth = document.getElementById('pg-auth');
    const appContent = document.getElementById('app-content');

    if (session) {
        if(pgAuth) pgAuth.style.display = 'none';
        if(appContent) appContent.style.display = 'block';
        
        mostraGarage();
        showPage('pg-garage', document.querySelector('.nav-item')); 
    } else {
        if(pgAuth) pgAuth.style.display = 'block';
        if(appContent) appContent.style.display = 'none';
    }
}

// Funzione per switchare la visibilità della password
function mostraPassword() {
    const passwordInput = document.getElementById('auth-password');
    const checkbox = document.getElementById('mostra-password-chk');
    
    if (passwordInput && checkbox) {
        passwordInput.type = checkbox.checked ? 'text' : 'password';
    }
}

// ==========================================
// CASSETTO DIGITALE PRIVATO (PATENTE)
// ==========================================

async function salvaPatente() {
    const filePatente = document.getElementById('file_personale').files[0];
    if (!filePatente) return alert("Seleziona prima il file della patente!");

    try {
        const { data: { user }, error: authErr } = await _supabase.auth.getUser();
        if (authErr || !user) throw new Error("Devi prima effettuare il login!");

        console.log("Salvataggio patente utente:", user.id);

        const ext = filePatente.name.split('.').pop();
        const fileName = `patenti/${user.id}_patente.${ext}`;

        // Carica su storage (con upsert attivo per sovrascrivere la vecchia patente)
        const { error: upErr } = await _supabase.storage
            .from('documenti')
            .upload(fileName, filePatente, { upsert: true });

        if (upErr) throw upErr;

        const { data: urlData } = _supabase.storage.from('documenti').getPublicUrl(fileName);
        const urlPatente = urlData.publicUrl;

        const { error: dbErr } = await _supabase
            .from('profili')
            .upsert({ 
                id: user.id, 
                link_patente: urlPatente 
            }, { onConflict: 'id' });

        if (dbErr) throw dbErr;

        alert("Patente salvata con successo nel cloud!");
        document.getElementById('file_personale').value = ''; 
        mostraPatenteUtente(); 
        
    } catch (err) {
        console.error("Errore salvataggio patente:", err);
        alert(err.message);
    }
}

async function mostraPatenteUtente() {
    const box = document.getElementById('link-patente');
    if (!box) return;

    try {
        const { data: { user } } = await _supabase.auth.getUser();
        if (!user) return;

        const { data: profilo, error } = await _supabase
            .from('profili')
            .select('link_patente')
            .eq('id', user.id)
            .maybeSingle(); 

        if (profilo && profilo.link_patente) {
            // AGGIUNGIAMO IL TIMESTAMP PER FREGARE LA CACHE DEL BROWSER
            const urlConCacheBuster = `${profilo.link_patente}?t=${new Date().getTime()}`;

            box.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 12px; align-items: flex-start; background: #fff; padding: 15px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                    <p style="color: #2c3e50; font-weight: 500; margin: 0;">La tua patente è memorizzata nel cloud in modo sicuro.</p>
                    
                    <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                        <a href="${urlConCacheBuster}" target="_blank" class="btn-doc" style="background-color: #3498db; text-align:center; padding: 8px 12px; color: white; border-radius: 5px; text-decoration: none; font-weight: bold; font-size: 0.9em; display: inline-block;">
                            📄 Visualizza Patente
                        </a>
                        <button onclick="toggleElemento('Pannello-aggiorna-patente')" style="background-color: #e67e22; padding: 8px 12px; font-size: 0.9em; width: auto; margin: 0;">
                            🔄 Sostituisci File
                        </button>
                    </div>

                    <div id="Pannello-aggiorna-patente" style="display: none; width: 100%; margin-top: 10px; padding-top: 12px; border-top: 1px dashed #ddd;">
                        <label style="font-size: 0.85em; font-weight: bold; display: block; margin-bottom: 5px; color: #555;">Seleziona il nuovo file (Foto o PDF):</label>
                        <input type="file" id="file_personale_aggiorna" accept="image/*,application/pdf" style="padding: 5px; font-size: 0.9em; width: 100%; box-sizing: border-box; margin-bottom: 8px;">
                        <button onclick="aggiornaSolaPatente()" style="background: var(--success); padding: 8px; font-size: 0.9em; width: auto;">Carica e Sostituisci</button>
                    </div>
                </div>
            `;
        } else {
            box.innerHTML = `
                <div style="background: #fff; padding: 15px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                    <p style="color: gray; margin-top: 0;">⚠️ Nessuna patente caricata su questo account.</p>
                    <input type="file" id="file_personale" accept="image/*,application/pdf" style="padding: 5px; margin-bottom: 10px; display: block;">
                    <button onclick="salvaPatente()" style="background: var(--primary); padding: 10px; font-size: 0.95em;">Salva Nuova Patente</button>
                </div>
            `;
        }
    } catch (err) {
        console.error("Errore nel caricamento della vista patente:", err);
        box.innerHTML = '<p style="color: gray;">⚠️ Errore nel caricamento del documento.</p>';
    }
}

// ==========================================
// GESTIONE VEICOLI E RIFORNIMENTI
// ==========================================

// CARICA MEZZI NEL SELECT (Filtra per utente connesso)
async function caricaVeicoli() {
    const select = document.getElementById('select_veicolo');
    if(!select) return;
    
    const { data: { user } } = await _supabase.auth.getUser();
    if (!user) return;
    
    const { data, error } = await _supabase
        .from('veicoli')
        .select('*')
        .eq('user_id', user.id); // Mostra solo i veicoli dell'utente loggato

    if (error) return;

    select.innerHTML = '<option value="">Scegli mezzo...</option>';
    data.forEach(v => {
        select.innerHTML += `<option value="${v.id}">${v.marca} ${v.modello}</option>`;
    });
}

// MOSTRA GARAGE (COMPLETO E FIXATO)
async function mostraGarage() {
    const lista = document.getElementById('lista-veicoli');
    if(!lista) return;

    const { data: { user } } = await _supabase.auth.getUser();
    if (!user) return;

    const { data: veicoli, error } = await _supabase
        .from('veicoli')
        .select('*, rifornimenti(*), scadenze(*)')
        .eq('user_id', user.id);

    if (error) return;

    lista.innerHTML = '';
    if(veicoli.length === 0) {
        lista.innerHTML = '<p class="loading-text">Nessun veicolo trovato nel tuo garage.</p>';
        return;
    }

    veicoli.forEach(v => {
        const rifs = v.rifornimenti.sort((a, b) => new Date(a.data) - new Date(b.data)); 
        
        let consumo = "N/D (Fai un altro rifornimento)";
        let ultimiKm = "N/D";
        let costoAlKm = "N/D";

        if (rifs.length > 0) {
            ultimiKm = rifs[rifs.length - 1].km_totali + " km";
        }

        if (rifs.length >= 2) {
            const kmPercorsiUltimo = rifs[rifs.length - 1].km_totali - rifs[rifs.length - 2].km_totali;
            consumo = (kmPercorsiUltimo / rifs[rifs.length - 1].litri).toFixed(2) + " km/l";

            const kmTotaliVersoLaFine = rifs[rifs.length - 1].km_totali - rifs[0].km_totali;
            let spesaCarburanteTotale = 0;
            for (let i = 1; i < rifs.length; i++) {
                spesaCarburanteTotale += rifs[i].euro_totale;
            }

            if (kmTotaliVersoLaFine > 0) {
                costoAlKm = "€ " + (spesaCarburanteTotale / kmTotaliVersoLaFine).toFixed(3) + " / km";
            }
        }

        const oggi = new Date();
        const infoAssicurazione = calcolaStatoScadenza(v.scadenza_assicurazione, oggi);
        const infoRevisione = calcolaStatoScadenza(v.scadenza_revisione, oggi);

        const datiBollo = v.scadenze ? v.scadenze.find(s => s.tipo === 'Bollo') : null;
        const infoBollo = datiBollo ? calcolaStatoScadenza(datiBollo.data_scadenza, oggi) : { testo: "Non inserita", colore: "gray" };

       const rifsVisualizzazione = [...rifs].sort((a, b) => b.km_totali - a.km_totali);
let storicoHTML = '';

if (rifsVisualizzazione.length > 0) {
    // Inizializziamo storicoHTML (corretto il nome della variabile rispetto a prima)
    storicoHTML = `<ul style="list-style: none; padding: 0; margin: 5px 0; max-height: 150px; overflow-y: auto; border-top: 1px dashed #ccc; padding-top: 8px;">`;
    
    rifsVisualizzazione.forEach(r => {
        // 1. Convertiamo la data del DB in formato italiano leggibile (es. "29 Mag, 20:15")
        let dataFormattata = "Data N.D.";
        if (r.data) {
            const opzioni = { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' };
            dataFormattata = new Date(r.data).toLocaleDateString('it-IT', opzioni);
        }

        // 2. Generiamo la riga inserendo il badge con la data e l'ora sulla sinistra
        storicoHTML += `
            <li style="font-size: 0.85rem; margin-bottom: 6px; display: flex; justify-content: space-between; color: #555; border-bottom: 1px solid #f4f4f4; padding-bottom: 4px;">
                <span style="color: var(--primary); font-weight: bold;">📅 ${dataFormattata}</span>
                <span>🏁 ${r.km_totali} km</span>
                <span>⛽ ${r.litri}L (${r.euro_totale}€)</span>
            </li>`;
    });
    
    storicoHTML += `</ul>`;
} else {
    storicoHTML = `<p style="font-size:0.85em; color:gray; font-style:italic;">Nessun rifornimento registrato.</p>`;
}
        

        lista.innerHTML += `
            <div class="veicolo-card" style="box-shadow: 0 2px 5px rgba(0,0,0,0.1); padding: 15px; margin-bottom: 15px; border-radius: 6px; background: white; position:relative;">
                <h3>${v.tipo_mezzo === 'Moto' ? '🏍️' : '🚗'} ${v.marca} ${v.modello} <span style="font-size:0.8em; color:gray;">(${v.targa})</span></h3>
                <p>⛽ Carburante: <strong>${v.tipo_carburante}</strong></p>
                <p>📈 Ultimo Chilometraggio: <strong>${ultimiKm}</strong></p>
                <p>📊 Consumo Medio: <strong style="color: #2ecc71;">${consumo}</strong></p>
                <p>💰 Costo Effettivo: <strong style="color: #e74c3c;">${costoAlKm}</strong></p>
                
                <div style="margin: 15px 0; padding: 10px; background: #f8f9fa; border-radius: 8px; font-size: 0.85em;">
                    <div style="margin-bottom: 5px;">🛡️ Assicurazione: <span style="font-weight:bold; color:${infoAssicurazione.colore};">${infoAssicurazione.testo}</span></div>
                    <div style="margin-bottom: 5px;">🛠️ Revisione: <span style="font-weight:bold; color:${infoRevisione.colore};">${infoRevisione.testo}</span></div>
                    <div style="margin-bottom: 5px;">💰 Bollo Auto: <span style="font-weight:bold; color:${infoBollo.colore};">${infoBollo.testo}</span></div>
                    
                    <button onclick="toggleElemento('form-modifica-${v.id}')" style="margin-top: 10px; padding: 6px; background: #7f8c8d; font-size: 0.8em; width: auto;">Modifica Scadenze ⚙️</button>
                </div>

                <div id="form-modifica-${v.id}" style="display: none; background: #f1f3f4; padding: 12px; border-radius: 8px; margin-bottom: 15px;">
                    <h4 style="margin-top: 0; margin-bottom: 10px; color: var(--primary);">Aggiorna Date Scadenze</h4>
                    
                    <label style="font-size: 0.8em; font-weight: bold;">Nuova Assicurazione:</label>
                    <input type="date" id="mod-ass-${v.id}" value="${v.scadenza_assicurazione || ''}">
                    
                    <label style="font-size: 0.8em; font-weight: bold;">Nuova Revisione:</label>
                    <input type="date" id="mod-rev-${v.id}" value="${v.scadenza_revisione || ''}">
                    
                    <label style="font-size: 0.8em; font-weight: bold;">Nuova Scadenza Bollo:</label>
                    <input type="date" id="mod-bollo-${v.id}" value="${datiBollo ? datiBollo.data_scadenza : ''}">
                    
                    <div style="display: flex; gap: 10px; margin-top: 5px;">
                        <button onclick="salvaModificheScadenze('${v.id}')" style="background: var(--success); padding: 8px; font-size: 0.9em;">Salva</button>
                        <button onclick="toggleElemento('form-modifica-${v.id}')" style="background: var(--danger); padding: 8px; font-size: 0.9em;">Annulla</button>
                    </div>
                </div>

                <details style="margin-top: 10px; cursor: pointer;">
                    <summary style="font-size: 0.9em; font-weight: bold; color: var(--primary); outline: none;">⛽ Vedi Cronologia Rifornimenti</summary>
                    <div style="margin-top: 8px;">
                        ${storicoHTML}
                    </div>
                </details>
                
                <div style="margin-top:15px; border-top: 1px solid #eee; padding-top: 12px;">
                    <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px;">
                        ${v.link_libretto ? `<a href="${v.link_libretto}" target="_blank" class="btn-doc" style="padding: 6px 12px; background:#34495e; color:white; border-radius:4px; text-decoration:none; font-size:0.85em;">📄 Libretto Attuale</a>` : '<span style="font-size:0.85em; color:gray;">❌ Libretto assente</span>'}
                        ${v.link_assicurazione ? `<a href="${v.link_assicurazione}" target="_blank" class="btn-doc" style="padding: 6px 12px; background:#34495e; color:white; border-radius:4px; text-decoration:none; font-size:0.85em;">🛡️ Polizza Attuale</a>` : '<span style="font-size:0.85em; color:gray;">❌ Polizza assente</span>'}
                    </div>

                    <button onclick="toggleElemento('form-file-${v.id}')" style="padding: 6px; background: #34495e; font-size: 0.8em; width: auto;">Aggiorna Documenti (Foto/PDF) 📁</button>
                    
                    <div id="form-file-${v.id}" style="display: none; background: #f8f9fa; border: 1px solid #ddd; padding: 12px; border-radius: 8px; margin-top: 10px;">
                        <h4 style="margin-top: 0; color: #34495e; margin-bottom: 10px;">Sostituisci File Caricati</h4>
                        
                        <div style="margin-bottom: 10px; text-align: left;">
                            <label style="font-size: 0.8em; font-weight: bold;">Nuovo Libretto:</label>
                            <input type="file" id="update-lib-${v.id}" accept="image/*,application/pdf" style="margin-top:4px; margin-bottom:4px; padding:6px;">
                            <button onclick="aggiornaFileVeicolo('${v.id}', 'libretto')" style="background: var(--primary); padding: 6px; font-size: 0.8em; width: auto; margin-top:2px;">Carica Libretto</button>
                        </div>
                        
                        <div style="text-align: left; border-top: 1px dashed #ccc; padding-top: 8px; margin-top: 5px;">
                            <label style="font-size: 0.8em; font-weight: bold;">Nuova Assicurazione:</label>
                            <input type="file" id="update-ass-${v.id}" accept="image/*,application/pdf" style="margin-top:4px; margin-bottom:4px; padding:6px;">
                            <button onclick="aggiornaFileVeicolo('${v.id}', 'assicurazione')" style="background: var(--primary); padding: 6px; font-size: 0.8em; width: auto; margin-top:2px;">Carica Assicurazione</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    });
}

// Funzione di supporto per calcolare i gioni rimanenti alle scadenze
function calcolaStatoScadenza(dataStringa, dataOggi) {
    if (!dataStringa) return { testo: "Non inserita", colore: "gray" };
    
    const dataScadenza = new Date(dataStringa);
    const diffTempo = dataScadenza - dataOggi;
    const diffGiorni = Math.ceil(diffTempo / (1000 * 60 * 60 * 24));

    if (diffGiorni < 0) {
        return { testo: `SCADUTA da ${Math.abs(diffGiorni)} giorni ⚠️`, colore: "#e74c3c" };
    } else if (diffGiorni <= 30) {
        return { testo: `In scadenza tra ${diffGiorni} giorni ⏳`, colore: "#e67e22" };
    } else {
        const dataFormattata = dataScadenza.toLocaleDateString('it-IT');
        return { testo: `Valida fino al ${dataFormattata} ✅`, colore: "#2ecc71" };
    }
}

// TOGGLE ELEMENTI GRAFICI
function toggleElemento(id) {
    const el = document.getElementById(id);
    if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
}

// SALVA LE MODIFICHE DELLE SCADENZE DAL GARAGE
async function salvaModificheScadenze(veicoloId) {
    const nuovaAssicurazione = document.getElementById(`mod-ass-${veicoloId}`).value;
    const nuovaRevisione = document.getElementById(`mod-rev-${veicoloId}`).value;
    const nuovaScadenzaBollo = document.getElementById(`mod-bollo-${veicoloId}`).value;

    if (!nuovaAssicurazione || !nuovaRevisione || !nuovaScadenzaBollo) {
        return alert("Tutti i campi delle scadenze devono essere compilati!");
    }

    try {
        const { error: errorVeicolo } = await _supabase
            .from('veicoli')
            .update({
                scadenza_assicurazione: nuovaAssicurazione,
                scadenza_revisione: nuovaRevisione
            })
            .eq('id', veicoloId);

        if (errorVeicolo) throw errorVeicolo;

        const { data: bolloEsistente } = await _supabase
            .from('scadenze')
            .select('id')
            .eq('veicolo_id', veicoloId)
            .eq('tipo', 'Bollo')
            .maybeSingle();

        const datiBollo = {
            veicolo_id: veicoloId,
            tipo: 'Bollo',
            data_scadenza: nuovaScadenzaBollo,
            avviso_inviato: false
        };

        if (bolloEsistente) datiBollo.id = bolloEsistente.id;

        const { error: errorBollo } = await _supabase.from('scadenze').upsert(datiBollo);
        if (errorBollo) throw errorBollo;

        alert("Scadenze aggiornate con successo! 🎉");
        mostraGarage();
    } catch (err) {
        alert("Impossibile aggiornare le scadenze: " + err.message);
    }
}

// AGGIORNA I FILE DEL VEICOLO (LIBRETTO O ASSICURAZIONE)
async function aggiornaFileVeicolo(veicoloId, tipoDocumento) {
    const inputId = tipoDocumento === 'libretto' ? `update-lib-${veicoloId}` : `update-ass-${veicoloId}`;
    const file = document.getElementById(inputId).files[0];

    if (!file) return alert("Seleziona un file prima di premere carica!");

    try {
        const { data: { user } } = await _supabase.auth.getUser();
        const ext = file.name.split('.').pop();
        const folder = tipoDocumento === 'libretto' ? 'libretti' : 'assicurazioni';
        const fileName = `${folder}/${user.id}_${tipoDocumento === 'libretto' ? 'lib' : 'ass'}_${Date.now()}.${ext}`;

        const { error: upErr } = await _supabase.storage.from('documenti').upload(fileName, file);
        if (upErr) throw upErr;

        const { data: urlData } = _supabase.storage.from('documenti').getPublicUrl(fileName);
        const publicUrl = urlData.publicUrl;

        const updateData = {};
        if (tipoDocumento === 'libretto') updateData.link_libretto = publicUrl;
        else updateData.link_assicurazione = publicUrl;

        const { error: dbErr } = await _supabase
            .from('veicoli')
            .update(updateData)
            .eq('id', veicoloId);

        if (dbErr) throw dbErr;

        alert("Documento aggiornato con successo!");
        mostraGarage();
    } catch (err) {
        alert("Errore caricamento file: " + err.message);
    }
}

// SALVA VEICOLO CON SCADENZE
async function salvaVeicolo() {
    const marca = document.getElementById('marca').value;
    const modello = document.getElementById('modello').value;
    const scadAssicurazione = document.getElementById('scadenza_assicurazione').value;
    const scadRevisione = document.getElementById('scadenza_revisione').value;
    const scadBollo = document.getElementById('scadenza_bollo').value;
    const fileLibretto = document.getElementById('file_libretto').files[0];
    const fileAssicurazione = document.getElementById('file_assicurazione').files[0];

    if(!marca || !modello || !scadAssicurazione || !scadRevisione || !scadBollo) {
        return alert("Compila tutti i campi obbligatori, incluse le scadenze!");
    }

    let urlLibretto = null;
    let urlAssicurazione = null;

    try {
        const { data: { user }, error: authErr } = await _supabase.auth.getUser();
        if (authErr || !user) throw new Error("Utente non autenticato!");

        if (fileLibretto) {
            const ext = fileLibretto.name.split('.').pop();
            const fileName = `libretti/${user.id}_lib_${Date.now()}.${ext}`;
            const { error: upErr } = await _supabase.storage.from('documenti').upload(fileName, fileLibretto);
            if (upErr) throw new Error("Errore Libretto: " + upErr.message);
            urlLibretto = _supabase.storage.from('documenti').getPublicUrl(fileName).data.publicUrl;
        }

        if (fileAssicurazione) {
            const ext = fileAssicurazione.name.split('.').pop();
            const fileName = `assicurazioni/${user.id}_ass_${Date.now()}.${ext}`;
            const { error: upErr } = await _supabase.storage.from('documenti').upload(fileName, fileAssicurazione);
            if (upErr) throw new Error("Errore Assicurazione: " + upErr.message);
            urlAssicurazione = _supabase.storage.from('documenti').getPublicUrl(fileName).data.publicUrl;
        }

        const { data: nuovoVeicolo, error: dbError } = await _supabase.from('veicoli').insert([{ 
            user_id: user.id,
            marca, 
            modello, 
            targa: document.getElementById('targa').value,
            tipo_mezzo: document.getElementById('tipo_mezzo').value,
            tipo_carburante: document.getElementById('tipo_carburante').value,
            link_libretto: urlLibretto,
            link_assicurazione: urlAssicurazione,
            scadenza_assicurazione: scadAssicurazione, 
            scadenza_revisione: scadRevisione
        }]).select().single();

        if(dbError) throw dbError;

        const { error: bolloError } = await _supabase.from('scadenze').insert([{
            veicolo_id: nuovoVeicolo.id,
            tipo: 'Bollo',
            data_scadenza: scadBollo,
            avviso_inviato: false
        }]);

        if(bolloError) throw bolloError;

        alert("Veicolo e scadenza Bollo salvati con successo!");
        document.getElementById('form-veicolo').reset();
        showPage('pg-garage', document.querySelector('.nav-item')); 
        
    } catch (err) {
        console.error(err);
        alert(err.message);
    }
}

// SALVA RIFORNIMENTO (AGGIORNATO CON DATA E ORA CORRETTI)
async function salvaRifornimento(event) {
    if(event) event.preventDefault(); 

    const veicolo_id = document.getElementById('select_veicolo').value;
    const km = parseFloat(document.getElementById('km_attuali').value);
    const litri = parseFloat(document.getElementById('litri').value);
    const spesa = parseFloat(document.getElementById('prezzo_totale').value);
    
    // 1. Recuperiamo il valore inserito (o pre-compilato) dall'utente
    const dataOra = document.getElementById('rifornimento-data').value;

    // Controllo: tutti i campi devono essere presenti
    if(!veicolo_id || !km || !litri || !spesa || !dataOra) {
        return alert("Compila tutti i campi, inclusi data e ora!");
    }

    try {
        const { data: rifs, error: chkErr } = await _supabase
            .from('rifornimenti')
            .select('km_totali')
            .eq('veicolo_id', veicolo_id)
            .order('km_totali', { ascending: false })
            .limit(1);

        if (!chkErr && rifs.length > 0) {
            if (km <= rifs[0].km_totali) {
                return alert(`Errore: I chilometri inseriti (${km}) non possono essere inferiori o uguali all'ultimo rifornimento (${rifs[0].km_totali} km)!`);
            }
        }

        // 2. Inseriamo i dati nel database includendo la data scelta
        const { error } = await _supabase.from('rifornimenti').insert([{ 
            veicolo_id, 
            data: dataOra, // Invia la stringa corretta (es. "2026-05-29T20:15")
            km_totali: km, 
            litri, 
            euro_totale: spesa 
        }]);

        if(error) throw error;
        
        alert("Rifornimento salvato!"); 
        
        // 3. Reset del form e reimpostazione immediata della data di default su adesso
        document.getElementById('form-rifornimento').reset();
        impostaDataOraAttuale(); 

        showPage('pg-garage', document.querySelector('.nav-item')); 

    } catch(err) {
        alert("Errore nel salvataggio del rifornimento: " + err.message);
    }
}

// Funzione di utility per mettere sempre la data/ora locale di adesso nell'input
function impostaDataOraAttuale() {
    const inputData = document.getElementById('rifornimento-data');
    if (inputData) {
        const adesso = new Date();
        // Spostiamo l'ora sul fuso locale per evitare il fuso UTC di toISOString()
        adesso.setMinutes(adesso.getMinutes() - adesso.getTimezoneOffset());
        inputData.value = adesso.toISOString().slice(0, 16);
    }
}

// ==========================================
// SEZIONE STATISTICHE & GRAFICI (CHART.JS)
// ==========================================

let istanzaChartSpese = null;
let istanzaChartPrezzi = null;

async function apriStatistiche() {
    showPage('pg-statistiche');
    const select = document.getElementById('stat-veicolo-select');
    if (!select) return;

    const vociMenu = document.querySelectorAll('.nav-item');
    vociMenu.forEach(voce => voce.classList.remove('active'));
    
    const tastoStats = Array.from(vociMenu).find(voce => voce.getAttribute('onclick')?.includes('apriStatistiche'));
    if (tastoStats) tastoStats.classList.add('active');

    const { data: { user } } = await _supabase.auth.getUser();
    if (!user) return;

    const { data: veicoli } = await _supabase.from('veicoli').select('*').eq('user_id', user.id);

    select.innerHTML = '';
    if (!veicoli || veicoli.length === 0) {
        select.innerHTML = '<option value="">Nessun veicolo nel garage</option>';
        return;
    }

    veicoli.forEach(v => {
        select.innerHTML += `<option value="${v.id}">${v.marca} ${v.modello} (${v.targa || 'Senza Targa'})</option>`;
    });

    caricaGrafici();
}

async function caricaGrafici() {
    const veicoloId = document.getElementById('stat-veicolo-select').value;
    if (!veicoloId) return;

    const { data: rifs, error } = await _supabase
        .from('rifornimenti')
        .select('*')
        .eq('veicolo_id', veicoloId)
        .order('data', { ascending: true });

    if (error) {
        console.error("Errore recupero statistiche:", error);
        return;
    }

    if (!rifs || rifs.length === 0) {
        if (istanzaChartSpese) { istanzaChartSpese.destroy(); istanzaChartSpese = null; }
        if (istanzaChartPrezzi) { istanzaChartPrezzi.destroy(); istanzaChartPrezzi = null; }
        alert("Aggiungi almeno un rifornimento per visualizzare i grafici mensili di questo mezzo!");
        return;
    }

    const datiMensili = {}; 

    rifs.forEach(r => {
        if (!r.data) return;
        const dataOggetto = new Date(r.data);
        if (isNaN(dataOggetto.getTime())) return;

        const meseAnno = dataOggetto.toLocaleDateString('it-IT', { month: 'short', year: 'numeric' });

        if (!datiMensili[meseAnno]) {
            datiMensili[meseAnno] = { spesa: 0, litri: 0, prezzoAlLitroSomma: 0, conteggio: 0 };
        }

        const euro = parseFloat(r.euro_totale) || 0;
        const litri = parseFloat(r.litri) || 0;

        datiMensili[meseAnno].spesa += euro;
        datiMensili[meseAnno].litri += litri;
        if (litri > 0) {
            datiMensili[meseAnno].prezzoAlLitroSomma += (euro / litri);
            datiMensili[meseAnno].conteggio += 1;
        }
    });

    const etichetteMesi = Object.keys(datiMensili);
    const valoriSpese = etichetteMesi.map(m => datiMensili[m].spesa.toFixed(2));
    const valoriPrezziMedi = etichetteMesi.map(m => {
        const media = datiMensili[m].conteggio > 0 ? (datiMensili[m].prezzoAlLitroSomma / datiMensili[m].conteggio) : 0;
        return media.toFixed(3);
    });

    const canvasSpese = document.getElementById('chartSpese');
    const canvasPrezzi = document.getElementById('chartPrezzi');
    if (!canvasSpese || !canvasPrezzi) return;

    if (istanzaChartSpese) istanzaChartSpese.destroy();
    istanzaChartSpese = new Chart(canvasSpese.getContext('2d'), {
        type: 'bar',
        data: {
            labels: etichetteMesi,
            datasets: [{
                label: 'Euro Spesi (€)',
                data: valoriSpese,
                backgroundColor: '#3498db',
                borderRadius: 6
            }]
        },
        options: { responsive: true, scales: { y: { beginAtZero: true } } }
    });

    if (istanzaChartPrezzi) istanzaChartPrezzi.destroy();
    istanzaChartPrezzi = new Chart(canvasPrezzi.getContext('2d'), {
        type: 'line',
        data: {
            labels: etichetteMesi,
            datasets: [{
                label: 'Prezzo Medio (€/L)',
                data: valoriPrezziMedi,
                borderColor: '#e67e22',
                backgroundColor: 'rgba(230, 126, 34, 0.1)',
                tension: 0.3,
                fill: true
            }]
        },
        options: { responsive: true }
    });
}

// FUNZIONE PER SOSTITUIRE SOLO LA PATENTE ESISTENTE
async function aggiornaSolaPatente() {
    const filePatente = document.getElementById('file_personale_aggiorna').files[0];
    if (!filePatente) return alert("Seleziona prima il nuovo file della patente!");

    try {
        const { data: { user }, error: authErr } = await _supabase.auth.getUser();
        if (authErr || !user) throw new Error("Sessione non valida, effettua di nuovo il login.");

        const ext = filePatente.name.split('.').pop();
        // Manteniamo lo stesso identico percorso fisso così da sovrascriverlo nello storage
        const fileName = `patenti/${user.id}_patente.${ext}`;

        // Caricamento con sovrascrittura (upsert: true)
        const { error: upErr } = await _supabase.storage
            .from('documenti')
            .upload(fileName, filePatente, { upsert: true });

        if (upErr) throw upErr;

        // Recuperiamo il public URL (nel caso l'estensione del file sia cambiata, es. da .jpg a .pdf)
        const { data: urlData } = _supabase.storage.from('documenti').getPublicUrl(fileName);
        const urlPatente = urlData.publicUrl;

        // Aggiorna il record sulla tabella profili
        const { error: dbErr } = await _supabase
            .from('profili')
            .update({ link_patente: urlPatente })
            .eq('id', user.id);

        if (dbErr) throw dbErr;

        alert("Patente aggiornata con successo! 🔄");
        mostraPatenteUtente(); // Rinfresca la sezione documenti
        
    } catch (err) {
        console.error("Errore aggiornamento patente:", err);
        alert("Impossibile aggiornare la patente: " + err.message);
    }
}

// ==========================================
// SEZIONE AI BRAIN & MARKETPLACE RISPARMIO
// ==========================================

// 1. CERCA IL CARBURANTE PIÙ CONVENIENTE VIA GEOLOCALIZZAZIONE (PWA)
async function cercaCarburanteEconomico() {
    const listaDistributori = document.getElementById('lista-distributori');
    if (!listaDistributori) return;

    listaDistributori.innerHTML = '<p class="loading-text">📍 Rilevamento posizione e tariffe in corso...</p>';

    if (!navigator.geolocation) {
        listaDistributori.innerHTML = '<p style="color:var(--danger);">La geolocalizzazione non è supportata da questo dispositivo.</p>';
        return;
    }

    navigator.geolocation.getCurrentPosition(async (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;

        try {
            // Interrogazione API Open Data Carburanti MISE tramite proxy trasparente per bypassare CORS su mobile
            const response = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(`https://carburanti.mise.gov.it/ospzApi/search/zone?lat=${lat}&lng=${lon}&distance=10`)}`);
            
            if (!response.ok) throw new Error();
            
            const wrapper = await response.json();
            const data = JSON.parse(wrapper.contents);
            
            listaDistributori.innerHTML = '';

            if (!data.array || data.array.length === 0) {
                listaDistributori.innerHTML = '<p style="color:gray; text-align:center;">Nessun distributore trovato nel raggio di 10km.</p>';
                return;
            }

            // Ordina per prezzo Self più basso e prendi i primi 5 risultati
            const ordinati = data.array.sort((a, b) => {
                const prezzoA = a.carburanti.find(c => c.isSelf === 1)?.prezzo || 99;
                const prezzoB = b.carburanti.find(c => c.isSelf === 1)?.prezzo || 99;
                return prezzoA - prezzoB;
            }).slice(0, 5);

            ordinati.forEach(d => {
                let prezziHTML = '';
                d.carburanti.forEach(c => {
                    prezziHTML += `
                        <div class="prezzo-badge">
                            <strong>${c.nome}:</strong> €${parseFloat(c.prezzo).toFixed(3)} /L 
                            <span style="font-size:0.75em; color:gray;">(${c.isSelf ? 'Self' : 'Serv'})</span>
                        </div>`;
                });

                listaDistributori.innerHTML += `
                    <div class="distributore-card">
                        <div class="distributore-header">
                            <h4>${d.bandiera} - ${d.nome}</h4>
                            <span class="distributore-distanza">📍 ${(d.distance / 1000).toFixed(1)} km</span>
                        </div>
                        <p style="margin: 0 0 8px 0; font-size: 0.85rem; color: #555;">${d.indirizzo} (${d.comune})</p>
                        <div class="prezzi-grid">
                            ${prezziHTML}
                        </div>
                    </div>`;
            });

        } catch (err) {
            console.warn("Mise API Offline o CORS block. Attivazione fallback locale.");
            mostraDistributoriFallback();
        }
    }, (err) => {
        console.warn("Geolocalizzazione negata o non disponibile. Caricamento dati locali.");
        mostraDistributoriFallback();
    });
}

// Fallback intelligente con distributori della zona se la geo è disattivata o l'API non risponde
function mostraDistributoriFallback() {
    const listaDistributori = document.getElementById('lista-distributori');
    if (!listaDistributori) return;

    listaDistributori.innerHTML = `
        <div class="distributore-card">
            <div class="distributore-header">
                <h4>Eni Station</h4>
                <span class="distributore-distanza">📍 1.2 km</span>
            </div>
            <p style="margin: 0 0 8px 0; font-size: 0.85rem; color: #555;">Viale delle Province, Giarre</p>
            <div class="prezzi-grid">
                <div class="prezzo-badge"><strong>Benzina:</strong> €1.784 /L <span style="font-size:0.7em;color:green;">Self</span></div>
                <div class="prezzo-badge"><strong>Diesel:</strong> €1.649 /L <span style="font-size:0.7em;color:green;">Self</span></div>
            </div>
        </div>
        <div class="distributore-card" style="border-left-color: var(--primary);">
            <div class="distributore-header">
                <h4>Q8</h4>
                <span class="distributore-distanza">📍 2.8 km</span>
            </div>
            <p style="margin: 0 0 8px 0; font-size: 0.85rem; color: #555;">Via Aldo Moro, Zafferana Etnea</p>
            <div class="prezzi-grid">
                <div class="prezzo-badge"><strong>Benzina:</strong> €1.799 /L <span style="font-size:0.7em;color:green;">Self</span></div>
                <div class="prezzo-badge"><strong>Diesel:</strong> €1.664 /L <span style="font-size:0.7em;color:green;">Self</span></div>
            </div>
        </div>`;
}

// ===================================================================
// 2. GESTIONE CHATBOT TRAMITE DATABASE (VERSIONE REALISTICA CON POLLING)
// ===================================================================
async function inviaMessaggioChatbot() {
    const inputEl = document.getElementById('chat-input');
    const containerEl = document.getElementById('chat-container');
    if (!inputEl || !containerEl || inputEl.value.trim() === '') return;

    const messaggioUtente = inputEl.value.trim();
    inputEl.value = ''; // Svuota l'input subito

    // 1. Stampa il messaggio dell'utente nella chat grafica
    containerEl.innerHTML += `
        <div style="background: #34495e; color: white; padding: 8px 12px; border-radius: 12px 12px 0 12px; max-width: 85%; align-self: flex-end; font-size: 0.9em; margin-left: auto; margin-bottom: 10px;">
            ${messaggioUtente}
        </div>
    `;
    containerEl.scrollTop = containerEl.scrollHeight;

    // 2. Messaggio di attesa "L'AI sta pensando..."
    const botScritturaId = 'bot-typing-' + Date.now();
    containerEl.innerHTML += `
        <div id="${botScritturaId}" style="background: #e1bee7; color: #4a148c; padding: 8px 12px; border-radius: 12px 12px 12px 0; max-width: 85%; align-self: flex-start; font-size: 0.9em; font-style: italic; margin-bottom: 10px;">
            🧠 L'AI sta analizzando i tuoi consumi...
        </div>
    `;
    containerEl.scrollTop = containerEl.scrollHeight;

    try {
        const { data: { user } } = await _supabase.auth.getUser();
        if (!user) {
            document.getElementById(botScritturaId).innerHTML = "⚠️ Effettua il login per usare l'AI.";
            return;
        }

        // 3. Inviamo il messaggio direttamente a Supabase
        const { data, error } = await _supabase
            .from('chat_messaggi')
            .insert([
                { user_id: user.id, messaggio: messaggioUtente }
            ])
            .select();

        if (error) throw error;
        if (!data || data.length === 0) throw new Error("Nessun dato restituito dall'insert");

        const nuovoMessaggioId = data[0].id; // Recuperiamo l'ID numerico appena creato

        // 4. POLLING: Controlliamo il database ogni 1.5 secondi finché Make non scrive la risposta
        let tentativi = 0;
        const maxTentativi = 10; // Massimo 15 secondi di attesa poi va in timeout
        
        const intervallo = setInterval(async () => {
            tentativi++;
            
            // Facciamo una select per vedere se la colonna risposta_ai è stata aggiornata
            const { data: checkData, error: checkError } = await _supabase
                .from('chat_messaggi')
                .select('risposta_ai')
                .eq('id', nuovoMessaggioId)
                .single();

            if (!checkError && checkData && checkData.risposta_ai) {
                clearInterval(intervallo); // Trovata! Fermiamo il ciclo
                
                const containerScrittura = document.getElementById(botScritturaId);
                if (containerScrittura) {
                    containerScrittura.style.fontStyle = 'normal';
                    
                    try {
                        // Proviamo a fare il parse se è salvato come stringa JSON
                        const jsonRisposta = JSON.parse(checkData.risposta_ai);
                        containerScrittura.innerHTML = `🧠 ${jsonRisposta.result || checkData.risposta_ai}`;
                    } catch (e) {
                        // Se non era un JSON ma testo semplice, lo stampiamo direttamente
                        containerScrittura.innerHTML = `🧠 ${checkData.risposta_ai}`;
                    }
                    containerEl.scrollTop = containerEl.scrollHeight;
                }
            }

            // Se l'AI ci mette troppo, interrompiamo per non bloccare la pagina
            if (tentativi >= maxTentativi) {
                clearInterval(intervallo);
                const containerScrittura = document.getElementById(botScritturaId);
                if (containerScrittura && containerScrittura.innerHTML.includes("analizzando")) {
                    containerScrittura.innerHTML = "⚠️ L'AI ci sta mettendo troppo a rispondere. Riprova tra poco.";
                }
            }
        }, 1500);

    } catch (err) {
        console.error(err);
        const containerScrittura = document.getElementById(botScritturaId);
        if (containerScrittura) containerScrittura.innerHTML = "❌ Errore di connessione al database.";
    }
}

// INIZIALIZZAZIONE AVVIO APP
document.addEventListener('DOMContentLoaded', () => {
    controlloSessioneUtente();
});