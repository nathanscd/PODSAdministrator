import { useParams } from "react-router-dom";
import WorkspacePage from "./WorkspacePage";

export default function NotesWorkspacePage() {
  const { pageId } = useParams<{ pageId: string }>();
  return (
      <WorkspacePage />
  );
}
