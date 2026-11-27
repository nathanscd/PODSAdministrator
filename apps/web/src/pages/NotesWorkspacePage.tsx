import { useParams } from "react-router-dom";
import WorkspaceWithFilesPage from "../components/WorkspaceWithFilesPage";
import WorkspacePage from "./WorkspacePage";

export default function NotesWorkspacePage() {
  const { pageId } = useParams<{ pageId: string }>();
  return (
    <WorkspaceWithFilesPage pageId={pageId}>
      <WorkspacePage />
    </WorkspaceWithFilesPage>
  );
}
