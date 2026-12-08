export function benchmarkProject(count: number) {
  return {
    schema: 'railx.project', version: 4,
    metadata: { name: '性能测试图' },
    canvas: { width: 2240, height: 2200 },
    settings: { background: '#ffffff', lineWidth: 5 },
    nodes: Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      name: 'Test station ' + (i + 1),
      station: true,
      position: [30 * (i % 74) + 15, 30 * Math.floor(i / 74) + 15],
    })),
    paths: Array.from({ length: Math.floor(count / 74) }, (_, i) => ({
      id: count + 1 + i, name: 'Line ' + (i + 1), kind: 'rail', color: i % 2 ? '#0a9d79' : '#e85d48',
      nodeIds: Array.from({ length: 74 }, (_, j) => i * 74 + j + 1),
    })),
  }
}
