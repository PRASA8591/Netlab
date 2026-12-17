import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyASsumTjTF9i_jz47nZ3hA8wINi2BdHaH8",
  authDomain: "netlab-7c157.firebaseapp.com",
  databaseURL: "https://netlab-7c157-default-rtdb.firebaseio.com",
  projectId: "netlab-7c157",
  storageBucket: "netlab-7c157.firebasestorage.app",
  messagingSenderId: "78203095447",
  appId: "1:78203095447:web:b2195d15809ac027e35cd2"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
