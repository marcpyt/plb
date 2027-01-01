// Łask. Na torze zachowujemy wszystkie trójkąty pola wysokości Rapiera.
// Poza torem jedno pole siatki graficznej obejmuje 4 × 4 pola fizyki.
export function laskMesh(track) {
  const { cells, size } = track.data;
  const { heights, dist: distances } = track;
  const width = cells + 1;
  if (!Number.isInteger(cells) || cells <= 0 || cells % 4 || !(size > 0) ||
      heights.length !== width * width || distances.length !== width * width) {
    throw new RangeError("Nieprawidłowa siatka wysokości toru Łask");
  }
  const step = size / cells, half = size / 2;
  const blocks = cells / 4, stride = blocks + 2;
  const fine = new Uint8Array(stride * stride);

  // Połowa przekątnej małego pola pokrywa odległość do najbliższej próbki
  // dla dowolnego punktu pasa o promieniu 6,5 m, także przy zakrętach.
  const radius = 6.5 + step * Math.SQRT1_2;
  function nearRoad(corner) {
    for (let z = 0; z <= 4; z++) {
      const row = corner + z * width;
      for (let x = 0; x <= 4; x++) {
        if (distances[row + x] <= radius) return true;
      }
    }
    return false;
  }
  for (let z = 0; z < blocks; z++) {
    for (let x = 0; x < blocks; x++) {
      fine[(z + 1) * stride + x + 1] = nearRoad(4 * (z * width + x));
    }
  }

  // Wszystkie pola dzielą narożniki. Każdy gęsty blok dodaje 9 punktów
  // wnętrza i po 3 na krawędź. Wspólną krawędź liczymy tylko raz.
  function neighbours(b) {
    return fine[b - 1] + fine[b + 1] + fine[b - stride] + fine[b + stride];
  }
  let vertexCount = (blocks + 1) ** 2, triangleCount = 0;
  for (let z = 0; z < blocks; z++) {
    for (let x = 0; x < blocks; x++) {
      const b = (z + 1) * stride + x + 1;
      if (fine[b]) {
        vertexCount += 9 + 3 * (4 - fine[b - 1] - fine[b - stride]);
        triangleCount += 32;
      } else {
        const sides = neighbours(b);
        if (sides) vertexCount++; // środek wachlarza trójkątów
        triangleCount += sides ? 4 + 3 * sides : 2;
      }
    }
  }

  const positions = new Float32Array(vertexCount * 3);
  const uv = new Float32Array(vertexCount * 2);
  const dist = new Float32Array(vertexCount);
  const indices = new Uint32Array(triangleCount * 3);
  const ids = new Uint32Array(width * width);
  let vertices = 0, index = 0;
  function vertex(sample) {
    if (ids[sample]) return ids[sample] - 1;
    const id = vertices++, x = sample % width, z = Math.floor(sample / width);
    ids[sample] = id + 1;
    positions[id * 3] = x * step - half;
    positions[id * 3 + 1] = heights[sample];
    positions[id * 3 + 2] = z * step - half;
    uv[id * 2] = x / cells;
    uv[id * 2 + 1] = 1 - z / cells;
    dist[id] = distances[sample];
    return id;
  }
  function quad(corner, span) {
    const a = vertex(corner), b = vertex(corner + span);
    const c = vertex(corner + span * width), d = vertex(corner + span * width + span);
    indices[index++] = a;
    indices[index++] = c;
    indices[index++] = b;
    indices[index++] = b;
    indices[index++] = c;
    indices[index++] = d;
  }
  // Podział każdego boku odpowiada sąsiadowi. Obie strony używają tych
  // samych indeksów i wysokości, również na niepłaskim poboczu.
  function fanSide(center, start, delta, split) {
    const jump = split ? 1 : 4;
    let previous = vertex(start);
    for (let k = jump; k <= 4; k += jump) {
      const next = vertex(start + k * delta);
      indices[index++] = center;
      indices[index++] = previous;
      indices[index++] = next;
      previous = next;
    }
  }
  for (let z = 0; z < blocks; z++) {
    for (let x = 0; x < blocks; x++) {
      const b = (z + 1) * stride + x + 1;
      const corner = 4 * (z * width + x);
      if (fine[b]) {
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 4; i++) quad(corner + j * width + i, 1);
      } else if (neighbours(b)) {
        const center = vertex(corner + 2 * width + 2);
        fanSide(center, corner, width, fine[b - 1]);
        fanSide(center, corner + 4 * width, 1, fine[b + stride]);
        fanSide(center, corner + 4 * width + 4, -width, fine[b + 1]);
        fanSide(center, corner + 4, -1, fine[b - stride]);
      } else {
        quad(corner, 4);
      }
    }
  }
  return { positions, uv, indices, dist };
}
