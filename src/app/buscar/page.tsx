import { SearchBox } from "@/components/SearchBox";

export default function BuscarPage() {
  return (
    <main className="section">
      <div className="section__head">
        <div>
          <h1>Buscar</h1>
          <p>Catálogo ao vivo via TMDB — digite o nome do filme</p>
        </div>
      </div>
      <SearchBox />
    </main>
  );
}
