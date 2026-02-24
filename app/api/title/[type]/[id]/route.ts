
import { NextResponse } from "next/server";

export async function GET(
  req: Request,
  { params }: { params: { type: string; id: string } }
) {
  const { type, id } = params;

  if (!id || !type) {
    return NextResponse.json({ ok: false, error: "Invalid params" });
  }

  const res = await fetch(
    `https://api.themoviedb.org/3/${type}/${id}?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}`
  );
  const data = await res.json();

  if (!data || data.success === false) {
    return NextResponse.json({ ok: false, error: "Not found" });
  }

  return NextResponse.json({
    ok: true,
    data: {
      title: data.title || data.name || "",
      release_date: data.release_date || data.first_air_date || "",
      rating: Math.round(data.vote_average * 10) / 10,
      poster: data.poster_path
        ? `https://image.tmdb.org/t/p/w500${data.poster_path}`
        : null,
      backdrop: data.backdrop_path
        ? `https://image.tmdb.org/t/p/w1280${data.backdrop_path}`
        : null,
      genres: data.genres?.map((g: any) => g.name) || [],
    },
  });
}
