"""Rebuild fixed-target routing after changing brain-surface.bin (NumPy/SciPy)."""
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra

models = Path(__file__).resolve().parents[1] / "assets/models"
data = (models / "brain-surface.bin").read_bytes()
count = int.from_bytes(data[:4], "little")
records = np.frombuffer(data, "u1", count=count * 12, offset=4).reshape(count, 12)
xyz = records[:, :6].copy().view("<i2").astype(float) / 32767
relief = records[:, 10:].copy().view("<i2").ravel() / 32767
faces = np.frombuffer(data, "<u4", offset=4 + count * 12).reshape(-1, 3)
edges = np.unique(np.sort(np.stack([faces.ravel(), np.roll(faces, 1, axis=1).ravel()], axis=1), axis=1), axis=0)
a, b = edges.T
cost = np.linalg.norm(xyz[a] - xyz[b], axis=1) + .015 * abs(relief[a] - relief[b])
graph = coo_matrix((cost, (a,b)), shape=(count,count)).tocsr()
graph = graph + graph.T
_, labels = connected_components(graph)
# Store byte-sized neighbor slots rather than ten 32-bit indices per vertex.
graph.sort_indices()
routes = np.zeros((count,10), dtype="u1")
for component in np.unique(labels):
    nodes = np.flatnonzero(labels == component)
    if len(nodes) < 2:
        continue
    target = nodes[np.argmax(xyz[nodes,1])]
    nearest = np.full(len(nodes), np.inf)
    for slot in range(min(10,len(nodes))):
        distances, parents = dijkstra(graph, indices=target, return_predecessors=True)
        valid = nodes[parents[nodes] >= 0]
        for vertex in valid:
            start,end = graph.indptr[vertex:vertex+2]
            routes[vertex,slot] = 1 + np.searchsorted(graph.indices[start:end], parents[vertex])
        nearest = np.minimum(nearest, distances[nodes])
        target = nodes[np.argmax(nearest)]
assert np.diff(graph.indptr).max() < 255
with (models / "brain-routes.bin").open("wb") as out:
    for arr in (graph.indptr.astype("<u4"), routes, graph.indices.astype("<u4")):
        out.write(arr.tobytes())
