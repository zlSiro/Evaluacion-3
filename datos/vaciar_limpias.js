// vaciar_limpias.js - vacia contentflow.reacciones_limpias antes de repetir el flujo de NiFi.
const cf = db.getSiblingDB("contentflow");

print("reacciones_limpias antes:   " + cf.reacciones_limpias.countDocuments());
const r = cf.reacciones_limpias.deleteMany({});
print("documentos eliminados:      " + r.deletedCount);
print("reacciones_limpias despues: " + cf.reacciones_limpias.countDocuments());
