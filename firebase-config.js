<script type="module">
  // Import the functions you need from the SDKs you need
  import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
  import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
  // TODO: Add SDKs for Firebase products that you want to use
  // https://firebase.google.com/docs/web/setup#available-libraries

  // Your web app's Firebase configuration
  // For Firebase JS SDK v7.20.0 and later, measurementId is optional
  const firebaseConfig = {
    apiKey: "AIzaSyBF4Yh8mCgkfZE7c39ehiWNCFH4fH3OEoI",
    authDomain: "sea-battle-d9627.firebaseapp.com",
    databaseURL: "https://sea-battle-d9627-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "sea-battle-d9627",
    storageBucket: "sea-battle-d9627.firebasestorage.app",
    messagingSenderId: "310842440696",
    appId: "1:310842440696:web:e16e1c8dd9f01aa305740d",
    measurementId: "G-QLGDLM382K"
  };

  // Initialize Firebase
  const app = initializeApp(firebaseConfig);
  const analytics = getAnalytics(app);
</script>
