// แปลง response จาก API ให้เป็นรูปแบบที่หน้าเว็บใช้
// ถ้าข้อมูลใช้ไม่ได้ -> throw เพื่อให้สคริปต์เก็บไฟล์เก่าไว้

const str = (v) => (typeof v === "string" ? v.trim() : "");

// APOD: ภาพ/วิดีโอดาราศาสตร์ประจำวันของ NASA
export function parseApod(json) {
  const title = str(json?.title);
  const url = str(json?.url);
  const mediaType = json?.media_type;
  if (!title || !url || (mediaType !== "image" && mediaType !== "video")) {
    throw new Error("bad apod");
  }
  return {
    date: str(json.date),
    title,
    mediaType,
    url,
    credit: str(json.copyright).replace(/\s+/g, " ") || "NASA",
    explanation: str(json.explanation),
  };
}
