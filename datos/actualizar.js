// actualizar.js - construye contentflow_analitica con aggregation pipelines terminados en $out.

const origen = db.getSiblingDB("contentflow");
const analitica = db.getSiblingDB("contentflow_analitica");

if (origen.reacciones_limpias.countDocuments() === 0) {
  throw new Error("reacciones_limpias esta vacia: ejecuta primero el flujo de NiFi.");
}

// T2: comentarios con texto (excluye vacios o solo espacios)
const comentarioConTexto = { comentario: { $regex: /\S/ } };

// El usuario/cluster no permite $out hacia otra base (la conexion se cierra).
// Cada pipeline termina en $out hacia tmp_<nombre> (base contentflow) y luego se
// reemplaza la coleccion destino en contentflow_analitica: re-ejecutar no duplica datos.
function publicar(nombre) {
  const tmp = origen.getCollection("tmp_" + nombre);
  const docs = tmp.find().toArray();
  const dest = analitica.getCollection(nombre);
  dest.drop();
  if (docs.length > 0) dest.insertMany(docs);
  tmp.drop();
  print("OK " + nombre + ": " + dest.countDocuments() + " documentos");
}

// 1) interacciones_publicacion  (una por publicacion)
origen.publicaciones.aggregate([
  // T4: fecha de texto -> fecha
  { $addFields: { fecha_dt: { $toDate: "$fecha_publicacion" } } },
  // T5: cruces
  { $lookup: { from: "reacciones_limpias", localField: "_id", foreignField: "publicacion_id", as: "r" } },
  { $lookup: { from: "comentarios", localField: "_id", foreignField: "publicacion_id",
               pipeline: [{ $match: comentarioConTexto }], as: "c" } },
  // T6: metricas
  { $project: {
      _id: 1,
      categoria: 1,
      tipo: 1,
      fecha_publicacion: "$fecha_dt",
      hora: { $hour: "$fecha_dt" },
      reacciones: { $size: "$r" },
      comentarios: { $size: "$c" },
      interacciones: { $add: [{ $size: "$r" }, { $size: "$c" }] }
  } },
  { $out: "tmp_interacciones_publicacion" }
]);
publicar("interacciones_publicacion");

// 2) actividad_usuario  (uno por usuario)
origen.usuarios.aggregate([
  { $lookup: { from: "publicaciones", localField: "_id", foreignField: "usuario_id", as: "p" } },
  { $lookup: { from: "reacciones_limpias", localField: "_id", foreignField: "usuario_id", as: "r" } },
  { $lookup: { from: "comentarios", localField: "_id", foreignField: "usuario_id",
               pipeline: [{ $match: comentarioConTexto }], as: "c" } },
  // T3: normalizar pais (trim + minusculas + primera letra mayuscula)
  { $addFields: {
      pais_limpio: { $trim: { input: "$pais" } },
      interacciones: { $add: [{ $size: "$p" }, { $size: "$r" }, { $size: "$c" }] }
  } },
  { $addFields: {
      pais_limpio: { $concat: [
        { $toUpper: { $substrCP: [{ $toLower: "$pais_limpio" }, 0, 1] } },
        { $substrCP: [{ $toLower: "$pais_limpio" }, 1, 100] }
      ] }
  } },
  { $project: {
      _id: 1,
      nombre: 1,
      pais: "$pais_limpio",
      dispositivo: 1,
      interacciones: 1,
      segmento: { $switch: { branches: [
        { case: { $gte: ["$interacciones", 40] }, then: "Alto" },
        { case: { $gte: ["$interacciones", 10] }, then: "Medio" },
        { case: { $gte: ["$interacciones", 1] },  then: "Bajo" }
      ], default: "Inactivo" } }
  } },
  { $out: "tmp_actividad_usuario" }
]);
publicar("actividad_usuario");

// 3) cumplimiento_campanas  (una por campana)
origen.campanas.aggregate([
  { $lookup: { from: "reacciones_limpias", localField: "publicaciones_asociadas",
               foreignField: "publicacion_id", as: "r" } },
  { $lookup: { from: "comentarios", localField: "publicaciones_asociadas",
               foreignField: "publicacion_id",
               pipeline: [{ $match: comentarioConTexto }], as: "c" } },
  { $addFields: {
      reacciones_logradas: { $size: "$r" },
      comentarios_logrados: { $size: "$c" },
      meta_reacciones: "$metricas_objetivo.reacciones",
      meta_comentarios: "$metricas_objetivo.comentarios"
  } },
  { $addFields: {
      cumplimiento_reacciones: { $round: [{ $multiply: [{ $divide: ["$reacciones_logradas", "$meta_reacciones"] }, 100] }, 1] },
      cumplimiento_comentarios: { $round: [{ $multiply: [{ $divide: ["$comentarios_logrados", "$meta_comentarios"] }, 100] }, 1] }
  } },
  { $project: {
      _id: 1, nombre: 1,
      reacciones_logradas: 1, comentarios_logrados: 1,
      meta_reacciones: 1, meta_comentarios: 1,
      cumplimiento_reacciones: 1, cumplimiento_comentarios: 1,
      estado: { $switch: { branches: [
        { case: { $and: [{ $gte: ["$cumplimiento_reacciones", 100] }, { $gte: ["$cumplimiento_comentarios", 100] }] }, then: "Cumplida" },
        { case: { $or:  [{ $gte: ["$cumplimiento_reacciones", 100] }, { $gte: ["$cumplimiento_comentarios", 100] }] }, then: "Parcial" }
      ], default: "No cumplida" } }
  } },
  { $out: "tmp_cumplimiento_campanas" }
]);
publicar("cumplimiento_campanas");

// Verificacion rapida (para capturas del informe)
print("----- RESUMEN -----");
print("reacciones (crudas):       " + origen.reacciones.countDocuments());
print("reacciones_limpias:        " + origen.reacciones_limpias.countDocuments());
print("comentarios (total):       " + origen.comentarios.countDocuments());
print("comentarios vacios:        " + origen.comentarios.countDocuments({ comentario: { $not: { $regex: /\S/ } } }));
print("interacciones_publicacion: " + analitica.interacciones_publicacion.countDocuments() + " (esperado 600)");
print("actividad_usuario:         " + analitica.actividad_usuario.countDocuments() + " (esperado 300)");
print("cumplimiento_campanas:     " + analitica.cumplimiento_campanas.countDocuments() + " (esperado 12)");
print("paises distintos:          " + analitica.actividad_usuario.distinct("pais").length + " (esperado 6) -> " + analitica.actividad_usuario.distinct("pais"));
