# shared implementation constraints

Centralize target URL, dimensions, coordinates, selectors, storage keys, limits, and errors in constants.ts. types.ts defines stable serializable interfaces; constructors live in their owning domains. Keep shared independent of every product domain and browser APIs. Test validation behavior at the owning consumer boundary.

Follow root policies and read this domain's glossary before changing its public vocabulary. Update README ownership with new direct children.
