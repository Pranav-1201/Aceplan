import { useState, type ChangeEvent } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { AvatarEditorDialog } from "@/components/AvatarEditorDialog";
import { SelectField, TextField } from "@/components/Fields";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GUEST } from "@/data/guest";
import { useChange } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { todayLocal } from "@/lib/localDate";
import { uploadAvatar } from "@/lib/privateFiles";
import { cn } from "@/lib/utils";

const PROFESSIONS = ["Student", "Undergraduate", "Postgraduate", "Masters", "Professor", "Employee"];

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`);
const schema = z.object({
  full_name: text(100),
  username: text(40),
  profession: z.string(),
  school_name: text(200),
  birthday: z.string().refine((day) => day <= todayLocal(), "Choose a day in the past"),
});

/** A label that looks like a button and opens the file picker inside it. */
export const fileButton = "inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card";

// Name, picture and the like. The picture is the one public file (D20), so the card says so.
export const PersonalCard = ({ profile }: { profile: Row<"profiles"> }) => {
  // A picture needs an account to be kept in.
  const guest = profile.id === GUEST;
  const change = useChange();
  const [picture, setPicture] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const form = useForm(schema, {
    full_name: profile.full_name ?? "",
    username: profile.username ?? "",
    profession: profile.profession ?? "",
    school_name: profile.school_name ?? "",
    birthday: profile.birthday ?? "",
  });

  const save = form.submit((values) =>
    change((store) => store.update("profiles", profile.id, {
      full_name: values.full_name,
      // Empty is saved as nothing: two students without a nickname must not count as the same one.
      username: values.username || null,
      profession: values.profession || null,
      school_name: values.school_name || null,
      birthday: values.birthday || null,
    }), {
      done: "Profile saved",
      explain: (error) => ((error as { code?: string }).code === "23505" ? "This nickname is taken. Choose another one." : null),
    }));

  const closeEditor = () => {
    if (picture) URL.revokeObjectURL(picture);
    setPicture(null);
  };
  const choosePicture = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Lets the student choose the same file again after closing the editor.
    event.target.value = "";
    if (!file) return;
    if (file.type.startsWith("image/")) setPicture(URL.createObjectURL(file));
    else toast.error("Choose an image file");
  };
  const savePicture = async (image: Blob) => {
    setUploading(true);
    const saved = await change(async (store) => store.update("profiles", profile.id, { avatar_url: await uploadAvatar(store.account, image) }), {
      done: "Picture saved", failed: "Could not upload the picture. Check your connection and try again.",
    });
    setUploading(false);
    if (saved) closeEditor();
  };

  const initial = (profile.full_name || profile.email || "?").charAt(0).toUpperCase();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">About you</CardTitle>
        <CardDescription>All of it is optional.{!guest && " Only you see the details, but your picture opens for anyone who has its address."}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {!guest && <div className="flex items-center gap-4">
          <Avatar className="h-20 w-20">
            <AvatarImage src={profile.avatar_url ?? undefined} alt="" />
            <AvatarFallback className="text-2xl">{initial}</AvatarFallback>
          </Avatar>
          <label className={cn("relative", fileButton)}>
            <Upload aria-hidden="true" className="h-4 w-4" />
            {uploading ? "Uploading" : "Change picture"}
            <input type="file" accept="image/*" className="sr-only" onChange={choosePicture} disabled={uploading} />
          </label>
        </div>}
        <form onSubmit={save} noValidate className="space-y-4">
          {!guest && <p className="break-words text-sm text-muted-foreground">You sign in as {profile.email}.</p>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Full name" autoComplete="name" field={form.field("full_name")} />
            <TextField label="Nickname" autoComplete="nickname" field={form.field("username")} />
            <SelectField label="I am a" field={form.field("profession")} options={[{ value: "", label: "Not given" }, ...PROFESSIONS.map((name) => ({ value: name, label: name }))]} />
            <TextField label="Birthday" type="date" max={todayLocal()} field={form.field("birthday")} />
          </div>
          <TextField label="School or college" field={form.field("school_name")} />
          <Button type="submit">Save</Button>
        </form>
      </CardContent>
      <AvatarEditorDialog open={picture !== null} onOpenChange={(open) => !open && closeEditor()} imageUrl={picture ?? ""} onSave={savePicture} />
    </Card>
  );
};
