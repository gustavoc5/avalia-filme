import { SearchBox } from "@/components/SearchBox";

export default function BuscarPage() {
  return (
    <main className="section">
      <div className="section__head">
        <div>
          <h1>Buscar</h1>
          <p>Encontre um filme e registre sua nota.</p>
        </div>
      </div>
      <SearchBox />
    </main>
  );
}
