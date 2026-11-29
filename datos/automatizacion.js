const cf = db.getSiblingDB("contentflow");
const an = db.getSiblingDB("contentflow_analitica");

// campaña con mayor cumplimiento de reacciones aún por debajo de 100
const c = an.cumplimiento_campanas.find({ cumplimiento_reacciones: { $lt: 100 } })
            .sort({ cumplimiento_reacciones: -1 }).limit(1).toArray()[0];
const pubs = cf.campanas.findOne({ _id: c._id }).publicaciones_asociadas;
print("Campaña objetivo: " + c.nombre + " (" + c.cumplimiento_reacciones + "% reacciones)");

// 20 usuarios inactivos
const inactivos = an.actividad_usuario.find({ segmento: "Inactivo" }).limit(20).toArray();

const nuevas = inactivos.map((u, i) => ({
  _id: "react_prueba_" + (i + 1),
  usuario_id: u._id,
  publicacion_id: pubs[i % pubs.length],
  tipo_reaccion: "Me gusta",
  fecha: "2025-07-10T12:" + String(i).padStart(2, "0") + ":00"
}));
cf.reacciones.insertMany(nuevas);
print("reacciones: " + cf.reacciones.countDocuments() + " (esperado 4860)");