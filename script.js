// ============================================
// RECONNAISSANCE FACIALE — script.js
// ============================================

// Base de données stockée dans le navigateur
let personnes = JSON.parse(localStorage.getItem("personnes") || "[]");

// Éléments HTML
const inputNom = document.getElementById("input-nom");
const btnEnregistrer = document.getElementById("btn-enregistrer");
const btnReconnaitre = document.getElementById("btn-reconnaitre");
const btnStopRec = document.getElementById("btn-stop-rec");
const videoReg = document.getElementById("video-reg");
const videoRec = document.getElementById("video-rec");
const overlayReg = document.getElementById("overlay-reg");
const ctxReg = overlayReg.getContext("2d");
const overlayRec = document.getElementById("overlay-rec");
const ctxRec = overlayRec.getContext("2d");
const hiddenCanvas = document.getElementById("hidden-canvas");
const hiddenCtx = hiddenCanvas.getContext("2d");
const statusReg = document.getElementById("status-reg");
const statusRec = document.getElementById("status-rec");
const resultBox = document.getElementById("result-box");
const resultName = document.getElementById("result-name");
const resultSwatch = document.getElementById("result-swatch");
const sectionReg = document.getElementById("section-reg");
const sectionRec = document.getElementById("section-rec");

let streamReg = null;
let streamRec = null;
let animReg = null;
let animRec = null;
let detectorReg = null;
let detectorRec = null;
let enregistre = false; // évite de capturer plusieurs fois

// ============================================
// NAVIGATION PAR ONGLETS
// ============================================
function showTab(nom, e) {
  document
    .querySelectorAll(".tab-content")
    .forEach((t) => t.classList.remove("active"));
  document
    .querySelectorAll(".tab")
    .forEach((t) => t.classList.remove("active"));
  document.getElementById("tab-" + nom).classList.add("active");
  e.target.classList.add("active");
  if (nom === "liste") afficherListe();
}

// ============================================
// ONGLET 1 : ENREGISTREMENT AUTO dès détection
// ============================================
btnEnregistrer.addEventListener("click", async () => {
  const nom = inputNom.value.trim();

  if (!nom) {
    statusReg.textContent = "Entre ton prénom d'abord !";
    statusReg.className = "status error";
    inputNom.focus();
    return;
  }

  btnEnregistrer.disabled = true;
  enregistre = false;

  try {
    // Activer la caméra
    streamReg = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
    });
    videoReg.srcObject = streamReg;
    await videoReg.play();
    sectionReg.classList.remove("hidden");

    // Initialiser le détecteur
    detectorReg =
      "FaceDetector" in window
        ? new FaceDetector({ fastMode: true, maxDetectedFaces: 1 })
        : null;

    statusReg.textContent = "Place-toi face à la caméra...";
    statusReg.className = "status active";

    // Lancer la boucle de détection
    loopEnregistrement(nom);
  } catch (e) {
    statusReg.textContent = "Erreur : " + e.message;
    statusReg.className = "status error";
    btnEnregistrer.disabled = false;
  }
});

// Boucle : attend qu'un visage soit visible, puis capture
async function loopEnregistrement(nom) {
  if (!streamReg || enregistre) return;

  // Adapter le canvas à la vidéo
  overlayReg.width = videoReg.videoWidth || 640;
  overlayReg.height = videoReg.videoHeight || 480;
  ctxReg.clearRect(0, 0, overlayReg.width, overlayReg.height);

  if (detectorReg && videoReg.readyState >= 2) {
    try {
      const faces = await detectorReg.detect(videoReg);

      if (faces.length > 0 && !enregistre) {
        const { x, y, width: w, height: h } = faces[0].boundingBox;

        // Dessiner un encadré vert = visage détecté
        dessinerEncadre(ctxReg, x, y, w, h, "#2e9c5a", "Visage détecté !");

        // Petit délai pour que l'utilisateur se voit encadré
        await attendre(600);

        if (enregistre) return; // sécurité double
        enregistre = true;

        // Capturer la photo
        hiddenCanvas.width = videoReg.videoWidth;
        hiddenCanvas.height = videoReg.videoHeight;
        hiddenCtx.drawImage(videoReg, 0, 0);
        const photo = hiddenCanvas.toDataURL("image/jpeg", 0.8);

        // Sauvegarder
        personnes.push({
          id: Date.now(),
          nom: nom,
          photo: photo,
          date: new Date().toLocaleDateString("fr-FR"),
        });
        localStorage.setItem("personnes", JSON.stringify(personnes));

        // Flash vert sur l'écran
        ctxReg.fillStyle = "rgba(46, 156, 90, 0.4)";
        ctxReg.fillRect(0, 0, overlayReg.width, overlayReg.height);
        ctxReg.fillStyle = "#ffffff";
        ctxReg.font = "bold 22px monospace";
        ctxReg.textAlign = "center";
        ctxReg.fillText(
          "✓ " + nom + " enregistré !",
          overlayReg.width / 2,
          overlayReg.height / 2,
        );

        statusReg.textContent = '✓ "' + nom + '" enregistré avec succès !';
        statusReg.className = "status success";

        // Arrêter la caméra après 1.5s
        await attendre(1500);
        arreterCameraReg();
      } else if (faces.length === 0) {
        // Aucun visage : cercle rouge indicatif
        const cx = overlayReg.width / 2;
        const cy = overlayReg.height / 2;
        ctxReg.strokeStyle = "#e05050";
        ctxReg.lineWidth = 2;
        ctxReg.setLineDash([8, 6]);
        ctxReg.beginPath();
        ctxReg.arc(cx, cy, 80, 0, Math.PI * 2);
        ctxReg.stroke();
        ctxReg.setLineDash([]);
        ctxReg.fillStyle = "rgba(224,80,80,0.12)";
        ctxReg.beginPath();
        ctxReg.arc(cx, cy, 80, 0, Math.PI * 2);
        ctxReg.fill();
        statusReg.textContent = "Place-toi dans le cercle...";
        statusReg.className = "status active";
      }
    } catch (_) {}
  }

  animReg = requestAnimationFrame(() => loopEnregistrement(nom));
}

function arreterCameraReg() {
  if (streamReg) {
    streamReg.getTracks().forEach((t) => t.stop());
    streamReg = null;
  }
  if (animReg) {
    cancelAnimationFrame(animReg);
    animReg = null;
  }
  sectionReg.classList.add("hidden");
  ctxReg.clearRect(0, 0, overlayReg.width, overlayReg.height);
  inputNom.value = "";
  btnEnregistrer.disabled = false;
  enregistre = false;
}

// ============================================
// ONGLET 2 : RECONNAISSANCE
// ============================================
btnReconnaitre.addEventListener("click", async () => {
  if (personnes.length === 0) {
    statusRec.textContent =
      "Aucune personne enregistrée. Enregistre-toi d'abord !";
    statusRec.className = "status error";
    return;
  }

  try {
    statusRec.textContent = "Activation de la caméra...";
    statusRec.className = "status active";

    streamRec = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
    });
    videoRec.srcObject = streamRec;
    await videoRec.play();

    sectionRec.classList.remove("hidden");
    btnReconnaitre.disabled = true;
    btnStopRec.disabled = false;

    if ("FaceDetector" in window) {
      detectorRec = new FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
      statusRec.textContent = "Positionne ton visage...";
    } else {
      statusRec.textContent =
        "Navigateur non supporté. Utilise Chrome ou Edge.";
      statusRec.className = "status error";
      return;
    }

    loopReconnaissance();
  } catch (e) {
    statusRec.textContent = "Erreur : " + e.message;
    statusRec.className = "status error";
  }
});

btnStopRec.addEventListener("click", () => {
  if (streamRec) {
    streamRec.getTracks().forEach((t) => t.stop());
    streamRec = null;
  }
  if (animRec) {
    cancelAnimationFrame(animRec);
    animRec = null;
  }
  ctxRec.clearRect(0, 0, overlayRec.width, overlayRec.height);
  sectionRec.classList.add("hidden");
  btnReconnaitre.disabled = false;
  btnStopRec.disabled = true;
  statusRec.textContent = "Caméra arrêtée.";
  statusRec.className = "status";
  resultBox.classList.add("hidden");
});

async function loopReconnaissance() {
  if (!streamRec) return;

  overlayRec.width = videoRec.videoWidth || 640;
  overlayRec.height = videoRec.videoHeight || 480;
  ctxRec.clearRect(0, 0, overlayRec.width, overlayRec.height);

  if (detectorRec && videoRec.readyState >= 2) {
    try {
      const faces = await detectorRec.detect(videoRec);

      faces.forEach((face, i) => {
        const { x, y, width: w, height: h } = face.boundingBox;
        const personne = trouverPersonne(x, y, w, h);
        const couleur = personne ? "#2e9c5a" : "#e05050";
        const label = personne ? personne.nom : "Inconnu";
        dessinerEncadre(ctxRec, x, y, w, h, couleur, label);

        if (i === 0) {
          if (personne) {
            resultBox.classList.remove("hidden");
            resultName.textContent = personne.nom;
            resultSwatch.innerHTML = `<img src="${personne.photo}" style="width:48px;height:48px;border-radius:50%;object-fit:cover;">`;
            statusRec.textContent = "Reconnu : " + personne.nom;
            statusRec.className = "status active";
          } else {
            resultBox.classList.add("hidden");
            statusRec.textContent = "Visage non reconnu...";
            statusRec.className = "status";
          }
        }
      });

      if (faces.length === 0) {
        resultBox.classList.add("hidden");
        statusRec.textContent = "Aucun visage détecté...";
        statusRec.className = "status";
      }
    } catch (_) {}
  }

  animRec = requestAnimationFrame(loopReconnaissance);
}

// ============================================
// COMPARAISON DE VISAGES
// ============================================
function extraireZones(source, x, y, w, h, estVideo) {
  const zones = [
    [0.3, 0.1, 0.4, 0.2],
    [0.1, 0.4, 0.3, 0.2],
    [0.6, 0.4, 0.3, 0.2],
    [0.3, 0.7, 0.4, 0.2],
  ];
  return zones.map(([ox, oy, ow, oh]) => {
    const zx = Math.max(0, Math.round(x + ox * w));
    const zy = Math.max(0, Math.round(y + oy * h));
    const zw = Math.max(1, Math.round(ow * w));
    const zh = Math.max(1, Math.round(oh * h));
    hiddenCanvas.width = zw;
    hiddenCanvas.height = zh;
    hiddenCtx.drawImage(
      source,
      estVideo ? zx : 0,
      estVideo ? zy : 0,
      estVideo ? zw : source.width,
      estVideo ? zh : source.height,
      0,
      0,
      zw,
      zh,
    );
    const d = hiddenCtx.getImageData(0, 0, zw, zh).data;
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i];
      g += d[i + 1];
      b += d[i + 2];
      n++;
    }
    return n ? [r / n, g / n, b / n] : [0, 0, 0];
  });
}

function trouverPersonne(x, y, w, h) {
  if (personnes.length === 0) return null;
  const actuel = extraireZones(videoRec, x, y, w, h, true);

  let meilleure = null;
  let meilleurScore = Infinity;

  personnes.forEach((p) => {
    if (!p._carac) {
      const img = new Image();
      img.src = p.photo;
      const tmp = document.createElement("canvas");
      tmp.width = img.naturalWidth || 200;
      tmp.height = img.naturalHeight || 200;
      tmp.getContext("2d").drawImage(img, 0, 0);
      p._carac = extraireZones(tmp, 0, 0, tmp.width, tmp.height, false);
    }
    let score = 0;
    actuel.forEach(([r, g, b], i) => {
      const [rr, rg, rb] = p._carac[i] || [0, 0, 0];
      score += Math.abs(r - rr) + Math.abs(g - rg) + Math.abs(b - rb);
    });
    score /= actuel.length;
    if (score < meilleurScore) {
      meilleurScore = score;
      meilleure = p;
    }
  });

  return meilleurScore < 55 ? meilleure : null;
}

// ============================================
// DESSIN ENCADRÉ
// ============================================
function dessinerEncadre(ctx, x, y, w, h, couleur, label) {
  const c = 18;
  ctx.strokeStyle = couleur;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  [
    [x, y, x + c, y],
    [x, y, x, y + c],
    [x + w, y, x + w - c, y],
    [x + w, y, x + w, y + c],
    [x, y + h, x + c, y + h],
    [x, y + h, x, y + h - c],
    [x + w, y + h, x + w - c, y + h],
    [x + w, y + h, x + w, y + h - c],
  ].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });

  const lw = Math.max(w, label.length * 9 + 16);
  ctx.fillStyle = couleur;
  ctx.beginPath();
  ctx.roundRect(x, y - 30, lw, 26, 4);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 13px monospace";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 8, y - 10);
}

// ============================================
// LISTE DES PERSONNES
// ============================================
function afficherListe() {
  const container = document.getElementById("liste-container");
  if (personnes.length === 0) {
    container.innerHTML = '<p class="status">Aucune personne enregistrée.</p>';
    return;
  }
  container.innerHTML = "";
  personnes.forEach((p) => {
    const item = document.createElement("div");
    item.className = "person-item";
    item.innerHTML = `
      <div class="person-left">
        <img src="${p.photo}" class="person-avatar" alt="${p.nom}">
        <div>
          <div class="person-name">${p.nom}</div>
          <div class="person-date">Enregistré le ${p.date}</div>
        </div>
      </div>
      <button class="btn-delete" onclick="supprimerPersonne(${p.id})">Supprimer</button>`;
    container.appendChild(item);
  });
}

function supprimerPersonne(id) {
  personnes = personnes.filter((p) => p.id !== id);
  localStorage.setItem("personnes", JSON.stringify(personnes));
  afficherListe();
}

// Utilitaire
function attendre(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

console.log(personnes.length + " personne(s) chargée(s).");
