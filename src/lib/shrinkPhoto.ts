// The photo of a timetable, made small enough for the AI. A phone's photo is often larger than the function
// parse-timetable accepts, and the AI needs no more than this to read it. Called by UploadTimetableDialog.
const SMALL_ENOUGH = 1_500_000; // Bytes
const LONGEST_SIDE = 2000; // Pixels

export async function shrinkPhoto(photo: Blob): Promise<Blob> {
  if (photo.size <= SMALL_ENOUGH) return photo;
  const picture = await createImageBitmap(photo); // Turns the picture the way the camera was held.
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "white"; // A JPEG has no transparency; without this it would become black.
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return new Promise((done, failed) =>
    canvas.toBlob((small) => (small ? done(small) : failed(new Error("The photo could not be made smaller"))), "image/jpeg", 0.85));
}
