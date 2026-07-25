import { db } from "./firebase";
import { collection, query, where, getDocs, writeBatch, doc, deleteDoc } from "firebase/firestore";

export async function deleteTenantAndData(tenantId: string) {
  if (!tenantId) throw new Error("Tenant ID kosong");

  const collections = ["categories", "products", "users", "orders", "ingredients", "cash_transactions"];
  
  for (const collName of collections) {
    const q = query(collection(db, collName), where("tenantId", "==", tenantId));
    const snap = await getDocs(q);
    
    let batch = writeBatch(db);
    let count = 0;
    
    for (const d of snap.docs) {
      batch.delete(d.ref);
      count++;
      if (count === 500) {
        await batch.commit();
        batch = writeBatch(db);
        count = 0;
      }
    }
    if (count > 0) {
      await batch.commit();
    }
  }

  // Hapus dokumen tenant itu sendiri
  await deleteDoc(doc(db, "tenants", tenantId));
}
