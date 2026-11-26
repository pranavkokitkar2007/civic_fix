import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
/*import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
*/
// =========================================================================
// 1. FIREBASE CONFIGURATION (Replace with your Firebase Project credentials)
// =========================================================================
const firebaseConfig = {
  apiKey: "YOUR_ACTUAL_API_KEY",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};

const isFirebaseConfigured =
  firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_");

let auth, db ;
if (isFirebaseConfigured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  // storage = getStorage(app);

} else {
  document.getElementById("demoBanner").classList.remove("hidden");
}

// =========================================================================
// 2. APPLICATION STATE & DOM REFERENCES
// =========================================================================
let currentUser = null;
let currentRole = "citizen";
let isRegisterMode = false;
let allComplaints = [];
let unsubscribeComplaints = null;

const authView = document.getElementById("authView");
const citizenDashboard = document.getElementById("citizenDashboard");
const adminDashboard = document.getElementById("adminDashboard");
const navUserSection = document.getElementById("navUserSection");
const userBadge = document.getElementById("userBadge");
const userEmailDisplay = document.getElementById("userEmailDisplay");

const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");
const authForm = document.getElementById("authForm");
const nameFieldGroup = document.getElementById("nameFieldGroup");
const roleFieldGroup = document.getElementById("roleFieldGroup");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const authError = document.getElementById("authError");

// =========================================================================
// 3. DEMO DATA FALLBACK (Runs seamlessly when Firebase keys aren't set yet)
// =========================================================================
const DEMO_STORAGE_KEY = "civicfix_demo_complaints_v1";

function getDemoComplaints() {
  const existing = localStorage.getItem(DEMO_STORAGE_KEY);
  if (existing) return JSON.parse(existing);

  const seed = [
    {
      id: "demo-101",
      title: "Broken Streetlight near MG Road Junction",
      category: "Streetlights",
      location: "MG Road, Ward 12",
      description: "Three consecutive LED poles are completely dark after 7 PM, creating visibility risks.",
      status: "In Progress",
      userId: "demo-citizen-uid",
      userEmail: "citizen@civicfix.demo",
      userName: "Aarav Sharma",
      photoUrl: "",
      createdAt: Date.now() - 86400000
    },
    {
      id: "demo-102",
      title: "Overflowing Garbage Bin Outside Public Park",
      category: "Garbage",
      location: "Greenview Colony Gate 2",
      description: "Waste has not been cleared for 3 days and is spilling onto the footpath.",
      status: "Pending",
      userId: "demo-citizen-uid",
      userEmail: "citizen@civicfix.demo",
      userName: "Aarav Sharma",
      photoUrl: "",
      createdAt: Date.now() - 43200000
    },
    {
      id: "demo-103",
      title: "Leaking Main Water Supply Valve",
      category: "Water",
      location: "4th Block, Nehru Nagar",
      description: "Continuous clean water leakage flooding the corner lane.",
      status: "Resolved",
      userId: "other-citizen",
      userEmail: "priya@civicfix.demo",
      userName: "Priya Nair",
      photoUrl: "",
      createdAt: Date.now() - 172800000
    }
  ];
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

function saveDemoComplaints(list) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(list));
  allComplaints = list;
  renderDashboards();
}

// =========================================================================
// 4. AUTHENTICATION HANDLERS
// =========================================================================
loginTab.addEventListener("click", () => {
  isRegisterMode = false;
  loginTab.classList.add("active");
  registerTab.classList.remove("active");
  nameFieldGroup.classList.add("hidden");
  roleFieldGroup.classList.add("hidden");
  authSubmitBtn.textContent = "Sign In";
  authError.classList.add("hidden");
});

registerTab.addEventListener("click", () => {
  isRegisterMode = true;
  registerTab.classList.add("active");
  loginTab.classList.remove("active");
  nameFieldGroup.classList.remove("hidden");
  roleFieldGroup.classList.remove("hidden");
  authSubmitBtn.textContent = "Create Account";
  authError.classList.add("hidden");
});

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.classList.add("hidden");

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const fullName = document.getElementById("fullName").value.trim() || email.split("@")[0];
  const selectedRole = document.getElementById("registerRole").value;

  if (!isFirebaseConfigured) {
    // Simulated login/register in Demo Mode
    const role = isRegisterMode
      ? selectedRole
      : email.toLowerCase().includes("admin")
      ? "admin"
      : "citizen";
    enterAppSession({ uid: "demo-" + email, email, displayName: fullName }, role);
    return;
  }

  authSubmitBtn.disabled = true;
  authSubmitBtn.textContent = isRegisterMode ? "Creating account..." : "Signing in...";

  try {
    if (isRegisterMode) {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await setDoc(doc(db, "users", cred.user.uid), {
        name: fullName,
        email,
        role: selectedRole,
        createdAt: serverTimestamp()
      });
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (err) {
    authError.textContent = err.message.replace("Firebase:", "").trim();
    authError.classList.remove("hidden");
  } finally {
    authSubmitBtn.disabled = false;
    authSubmitBtn.textContent = isRegisterMode ? "Create Account" : "Sign In";
  }
});

// Demo quick-login buttons
document.getElementById("demoCitizenBtn").addEventListener("click", () => {
  enterAppSession(
    { uid: "demo-citizen-uid", email: "citizen@civicfix.demo", displayName: "Aarav Sharma" },
    "citizen"
  );
});

document.getElementById("demoAdminBtn").addEventListener("click", () => {
  enterAppSession(
    { uid: "demo-admin-uid", email: "admin@civicfix.gov", displayName: "Municipal Officer" },
    "admin"
  );
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  if (unsubscribeComplaints) {
    unsubscribeComplaints();
    unsubscribeComplaints = null;
  }
  if (isFirebaseConfigured && auth.currentUser) {
    await signOut(auth);
  }
  currentUser = null;
  authView.classList.remove("hidden");
  citizenDashboard.classList.add("hidden");
  adminDashboard.classList.add("hidden");
  navUserSection.classList.add("hidden");
});

if (isFirebaseConfigured) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) return;
    let role = "citizen";
    try {
      const userSnap = await getDoc(doc(db, "users", user.uid));
      if (userSnap.exists() && userSnap.data().role) {
        role = userSnap.data().role;
      }
    } catch (e) {
      console.warn("Could not fetch user role, defaulting to citizen:", e);
    }
    enterAppSession(user, role);
  });
}

function enterAppSession(user, role) {
  currentUser = user;
  currentRole = role;

  authView.classList.add("hidden");
  navUserSection.classList.remove("hidden");
  userEmailDisplay.textContent = user.email;
  userBadge.textContent = role === "admin" ? "Municipal Admin" : "Citizen";

  if (role === "admin") {
    citizenDashboard.classList.add("hidden");
    adminDashboard.classList.remove("hidden");
  } else {
    adminDashboard.classList.add("hidden");
    citizenDashboard.classList.remove("hidden");
  }

  subscribeToComplaints();
}

// =========================================================================
// 5. REAL-TIME FIRESTORE LISTENER
// =========================================================================
function subscribeToComplaints() {
  if (!isFirebaseConfigured) {
    allComplaints = getDemoComplaints();
    renderDashboards();
    return;
  }

  if (unsubscribeComplaints) unsubscribeComplaints();

  const q = query(collection(db, "complaints"), orderBy("createdAt", "desc"));
  unsubscribeComplaints = onSnapshot(q, (snapshot) => {
    allComplaints = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data()
    }));
    renderDashboards();
  });
}

// =========================================================================
// 6. SUBMIT COMPLAINT (WITH FIREBASE STORAGE PHOTO UPLOAD)
// =========================================================================
/*const issuePhotoInput = document.getElementById("issuePhoto");
const photoPreviewBox = document.getElementById("photoPreviewBox");
const photoPreviewImg = document.getElementById("photoPreviewImg");

issuePhotoInput.addEventListener("change", () => {
  const file = issuePhotoInput.files[0];
  if (!file) {
    photoPreviewBox.classList.add("hidden");
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    photoPreviewImg.src = e.target.result;
    photoPreviewBox.classList.remove("hidden");
  };
  reader.readAsDataURL(file);
});

document.getElementById("complaintForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const submitBtn = document.getElementById("submitComplaintBtn");
  const feedback = document.getElementById("formFeedback");

  const title = document.getElementById("issueTitle").value.trim();
  const category = document.getElementById("issueCategory").value;
  const location = document.getElementById("issueLocation").value.trim();
  const description = document.getElementById("issueDescription").value.trim();
  const photoFile = issuePhotoInput.files[0];

  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";
  feedback.classList.add("hidden");

  try {
    let photoUrl = "";

    if (photoFile) {
      if (isFirebaseConfigured) {
        const storageRef = ref(
          storage,
          `complaints/${currentUser.uid}/${Date.now()}_${photoFile.name}`
        );
        const uploadSnap = await uploadBytes(storageRef, photoFile);
        photoUrl = await getDownloadURL(uploadSnap.ref);
      } else {
        photoUrl = photoPreviewImg.src || "";
      }
    }

    if (isFirebaseConfigured) {
      await addDoc(collection(db, "complaints"), {
        title,
        category,
        location,
        description,
        photoUrl,
        status: "Pending",
        userId: currentUser.uid,
        userEmail: currentUser.email,
        createdAt: serverTimestamp()
      });
    }else {
      const updated = [
        {
          id: "demo-" + Date.now(),
          title,
          category,
          location,
          description,
          photoUrl,
          status: "Pending",
          userId: currentUser.uid,
          userEmail: currentUser.email,
          createdAt: Date.now()
        },
        ...getDemoComplaints()
      ];
      saveDemoComplaints(updated);
    }

    e.target.reset();
    photoPreviewBox.classList.add("hidden");
    feedback.textContent = "✅ Issue reported successfully! Track its live status on the right.";
    feedback.classList.remove("hidden");
  } catch (err) {
    alert("Error submitting complaint: " + err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Complaint";
  }
});
*/
// Helper: Compress photo so it fits cleanly inside free Firestore documents
function compressImageToDataUrl(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// =========================================================================
// 6. SUBMIT COMPLAINT (100% FREE FIRESTORE — NO PAID STORAGE NEEDED)
// =========================================================================
const issuePhotoInput = document.getElementById("issuePhoto");
const photoPreviewBox = document.getElementById("photoPreviewBox");
const photoPreviewImg = document.getElementById("photoPreviewImg");

issuePhotoInput.addEventListener("change", () => {
  const file = issuePhotoInput.files[0];
  if (!file) {
    photoPreviewBox.classList.add("hidden");
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    photoPreviewImg.src = e.target.result;
    photoPreviewBox.classList.remove("hidden");
  };
  reader.readAsDataURL(file);
});

document.getElementById("complaintForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const submitBtn = document.getElementById("submitComplaintBtn");
  const feedback = document.getElementById("formFeedback");

  const title = document.getElementById("issueTitle").value.trim();
  const category = document.getElementById("issueCategory").value;
  const location = document.getElementById("issueLocation").value.trim();
  const description = document.getElementById("issueDescription").value.trim();
  const photoFile = issuePhotoInput.files[0];

  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";
  feedback.classList.add("hidden");

  try {
    let photoUrl = "";
    if (photoFile) {
      photoUrl = await compressImageToDataUrl(photoFile);
    }

    if (isFirebaseConfigured) {
      await addDoc(collection(db, "complaints"), {
        title,
        category,
        location,
        description,
        photoUrl,
        status: "Pending",
        userId: currentUser.uid,
        userEmail: currentUser.email,
        createdAt: serverTimestamp()
      });
    } else {
      const updated = [
        {
          id: "demo-" + Date.now(),
          title,
          category,
          location,
          description,
          photoUrl,
          status: "Pending",
          userId: currentUser.uid,
          userEmail: currentUser.email,
          createdAt: Date.now()
        },
        ...getDemoComplaints()
      ];
      saveDemoComplaints(updated);
    }

    e.target.reset();
    photoPreviewBox.classList.add("hidden");
    feedback.textContent = "✅ Issue reported successfully! Track its live status on the right.";
    feedback.classList.remove("hidden");
  } catch (err) {
    alert("Error submitting complaint: " + err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Complaint";
  }
});
// =========================================================================
// 7. ADMIN STATUS UPDATES
// =========================================================================
window.updateComplaintStatus = async function (complaintId, newStatus) {
  if (!isFirebaseConfigured) {
    const updated = getDemoComplaints().map((item) =>
      item.id === complaintId ? { ...item, status: newStatus } : item
    );
    saveDemoComplaints(updated);
    return;
  }

  try {
    await updateDoc(doc(db, "complaints", complaintId), {
      status: newStatus,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    alert("Failed to update status: " + err.message);
  }
};

// =========================================================================
// 8. RENDER CITIZEN & ADMIN DASHBOARDS
// =========================================================================
function getStatusBadgeClass(status) {
  if (status === "Resolved") return "status-resolved";
  if (status === "In Progress") return "status-progress";
  return "status-pending";
}

function escapeHtml(str = "") {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderDashboards() {
  if (currentRole === "admin") {
    renderAdminDashboard();
  } else {
    renderCitizenDashboard();
  }
}

function renderCitizenDashboard() {
  const listEl = document.getElementById("citizenComplaintsList");
  const countBadge = document.getElementById("citizenCountBadge");

  const myReports = allComplaints.filter((c) => c.userId === currentUser.uid);
  countBadge.textContent = `${myReports.length} Report${myReports.length === 1 ? "" : "s"}`;

  if (myReports.length === 0) {
    listEl.innerHTML = `<p class="empty-state">No complaints submitted yet. Use the form to report your first issue.</p>`;
    return;
  }

  listEl.innerHTML = myReports
    .map((item) => {
      const thumbHtml = item.photoUrl
        ? `<img src="${item.photoUrl}" alt="Issue photo" class="complaint-thumb" onclick="openPhotoModal('${item.photoUrl}', '${escapeHtml(item.title)}')" />`
        : "";

      return `
        <div class="complaint-item">
          ${thumbHtml}
          <div class="complaint-body">
            <div class="complaint-top">
              <span class="complaint-title">${escapeHtml(item.title)}</span>
              <span class="status-badge ${getStatusBadgeClass(item.status)}">${escapeHtml(item.status)}</span>
            </div>
            <div class="complaint-meta">
              <strong>${escapeHtml(item.category)}</strong> • 📍 ${escapeHtml(item.location)}
            </div>
            <p class="complaint-desc">${escapeHtml(item.description)}</p>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderAdminDashboard() {
  // KPI Counters
  document.getElementById("kpiTotal").textContent = allComplaints.length;
  document.getElementById("kpiPending").textContent = allComplaints.filter(
    (c) => c.status === "Pending"
  ).length;
  document.getElementById("kpiProgress").textContent = allComplaints.filter(
    (c) => c.status === "In Progress"
  ).length;
  document.getElementById("kpiResolved").textContent = allComplaints.filter(
    (c) => c.status === "Resolved"
  ).length;

  // Filters
  const searchTerm = document.getElementById("adminSearchInput").value.toLowerCase();
  const catFilter = document.getElementById("adminCategoryFilter").value;
  const statusFilter = document.getElementById("adminStatusFilter").value;

  const filtered = allComplaints.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchTerm) ||
      item.location.toLowerCase().includes(searchTerm);
    const matchesCat = catFilter === "All" || item.category === catFilter;
    const matchesStatus = statusFilter === "All" || item.status === statusFilter;
    return matchesSearch && matchesCat && matchesStatus;
  });

  const tbody = document.getElementById("adminComplaintsTableBody");
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No complaints match your current filters.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((item) => {
      const photoCell = item.photoUrl
        ? `<img src="${item.photoUrl}" class="table-thumb" alt="Photo" onclick="openPhotoModal('${item.photoUrl}', '${escapeHtml(item.title)}')" />`
        : `<div class="no-photo-box">No Photo</div>`;

      return `
        <tr>
          <td>${photoCell}</td>
          <td>
            <strong>${escapeHtml(item.title)}</strong><br/>
            <small style="color:#64748b;">📍 ${escapeHtml(item.location)}</small><br/>
            <small style="color:#475569;">${escapeHtml(item.description)}</small>
          </td>
          <td><strong>${escapeHtml(item.category)}</strong></td>
          <td><small>${escapeHtml(item.userEmail || "Citizen")}</small></td>
          <td>
            <span class="status-badge ${getStatusBadgeClass(item.status)}">${escapeHtml(item.status)}</span>
          </td>
          <td>
            <select class="status-select" onchange="updateComplaintStatus('${item.id}', this.value)">
              <option value="Pending" ${item.status === "Pending" ? "selected" : ""}>Pending</option>
              <option value="In Progress" ${item.status === "In Progress" ? "selected" : ""}>In Progress</option>
              <option value="Resolved" ${item.status === "Resolved" ? "selected" : ""}>Resolved</option>
            </select>
          </td>
        </tr>
      `;
    })
    .join("");
}

// Admin filter listeners
document.getElementById("adminSearchInput").addEventListener("input", renderAdminDashboard);
document.getElementById("adminCategoryFilter").addEventListener("change", renderAdminDashboard);
document.getElementById("adminStatusFilter").addEventListener("change", renderAdminDashboard);

// =========================================================================
// 9. PHOTO MODAL HELPERS
// =========================================================================
window.openPhotoModal = function (url, caption) {
  document.getElementById("modalImage").src = url;
  document.getElementById("modalCaption").textContent = caption;
  document.getElementById("photoModal").classList.remove("hidden");
};

window.closePhotoModal = function () {
  document.getElementById("photoModal").classList.add("hidden");
};


//    NEW CODE ADDED TO THE APP
// const firebaseConfig = {
//   apiKey: "YOUR_ACTUAL_API_KEY",
//   authDomain: "your-project.firebaseapp.com",
//   projectId: "your-project-id",
//   storageBucket: "your-project.appspot.com",
//   messagingSenderId: "1234567890",
//   appId: "1:1234567890:web:abcdef"
// };