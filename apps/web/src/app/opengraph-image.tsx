import { ImageResponse } from "next/og";

export const alt =
  "LerniaLMS – Pembelajaran daring yang rapi untuk setiap institusi";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          backgroundColor: "#0A0D17",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "-220px",
            right: "-180px",
            width: "560px",
            height: "560px",
            borderRadius: "50%",
            backgroundColor: "#2548F5",
            opacity: 0.55,
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-280px",
            left: "-160px",
            width: "520px",
            height: "520px",
            borderRadius: "50%",
            backgroundColor: "#FF7A1A",
            opacity: 0.35,
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 34,
            fontWeight: 700,
            letterSpacing: "4px",
            textTransform: "uppercase",
            color: "#9DB4FF",
          }}
        >
          LerniaLMS
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: "36px",
            fontSize: 72,
            fontWeight: 800,
            lineHeight: 1.15,
            maxWidth: "960px",
          }}
        >
          Pembelajaran daring yang rapi untuk setiap institusi
        </div>
        <div
          style={{
            display: "flex",
            marginTop: "36px",
            fontSize: 32,
            lineHeight: 1.4,
            color: "#C7CEDD",
            maxWidth: "980px",
          }}
        >
          Materi, tugas, nilai, dan kehadiran dalam satu sistem yang mudah
          dipakai guru, siswa, dan admin.
        </div>
      </div>
    ),
    { ...size },
  );
}
