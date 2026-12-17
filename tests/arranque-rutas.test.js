'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('todas las rutas de la API se pueden cargar sin errores de inicialización', () => {
  assert.doesNotThrow(() => require('../routes'));
});

test('las asociaciones nuevas de asignación quedaron registradas', () => {
  const { ProgramacionFormato, InspectorProgramacion, Inspeccion } = require('../models');
  assert.ok(ProgramacionFormato.associations.inspectoresAsignados);
  assert.ok(ProgramacionFormato.associations.alcanceProgramacion);
  assert.ok(InspectorProgramacion.associations.inspector);
  assert.ok(Inspeccion.associations.asignacionesInspectores);
});
