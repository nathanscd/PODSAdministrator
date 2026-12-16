import { useState, useEffect, useRef } from "react";
import { useAuth } from "../contexts/AuthContext";
import { 
  User as UserIcon, Camera, LogOut, Save, 
  ShieldCheck, Briefcase, FileText
} from "lucide-react"; 
import { signOut } from "firebase/auth"; 
import { auth, db } from "../firebase"; 
import { doc, updateDoc } from "firebase/firestore";
import { useNavigate } from "react-router-dom"; 
import { useLang } from "../contexts/LangContext"; 
import PageTransition from "../components/PageTransition";
import { useTitle } from "../hooks/useTitle";
import { Button } from "@/components/ui/button";
import { SettingsModal } from "@/components/SettingsModal";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"

export default function ProfilePage() {
  const { user, updateUserProfile, loading } = useAuth();
  const navigate = useNavigate(); 
  const { t } = useLang(); 
  const fileInputRef = useRef<HTMLInputElement>(null);
  useTitle(`${t.sidebar.profile} - PODS Administrator`);
  
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [bio, setBio] = useState("");
  const [photoURL, setphotoURL] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.displayName || "");
      setRole(user.role || "");
      setBio(user.bio || "");
      setphotoURL(user.photoURL || "");
    }
  }, [user]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_SIZE = 400;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, width, height);

        const base64String = canvas.toDataURL("image/webp", 0.8);
        setphotoURL(base64String);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    try {
      await updateUserProfile({ 
        displayName: name, 
        role, 
        bio
      });

      if (user?.uid) {
        await updateDoc(doc(db, "users", user.uid), {
          photoURL: photoURL
        });
      }

      alert((t as any).successMessage || "Profile updated!");
    } catch (error) {
      console.error(error);
      alert((t as any).errorMessage || "Error updating profile.");
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/login");
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) return (
    <div className="h-screen flex items-center justify-center bg-[var(--bg-app)]">
      <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-[var(--accent-color)]"></div>
    </div>
  );

  if (!user) return null;

  return (
    <PageTransition>
      <div className="min-h-screen pl-10 pr-15 bg-[var(--bg-app)] flex flex-col items-center justify-center ">

        <div className="w-full relative z-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="relative bg-red-900 h-100 max-w-screen mb-10 rounded-sm">
    
          </div>
          {/* Minimal Header */}
          <div className="flex flex-col justify-left items-left mx-10 gap-5 mb-10 -mt-20">
              <div 
              className="relative inline-block group cursor-pointer"
            >
              <div className="h-30 w-30 rounded-full bg-[var(--card-bg)] border border-[var(--border-color)] overflow-hidden">
                {photoURL ? (
                  <img 
                    src={photoURL} 
                    alt={name} 
                    className="w-full h-full object-cover" 
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[var(--accent-color)]/20 to-[var(--accent-color)]/5 flex items-center justify-center text-[var(--accent-color)] text-4xl font-black">
                    {name.charAt(0).toUpperCase() || "U"}
                  </div>
                )}
              </div>
            </div>
            
            <h1 className="text-4xl font-black text-[var(--text-primary)] -mt-3 tracking-tight">
              {name || "User Profile"}
            </h1>
            <p className="text-[var(--text-secondary)] -mt-4 text-xs opacity-60">
              @user.name — {role}
            </p>
            <p className="text-[var(--text-secondary)] text-sm">
              {bio}
            </p>
              <Button variant="secondary" className="w-fit" onClick={() => setSettingsOpen(true)}>Editar perfil</Button>
          </div>

          <div className="bg-[var(--secondary)] mx-10 -mt-5 rounded-sm">
            <NavigationMenu>
              <NavigationMenuList>
                <NavigationMenuItem>
                  <button className="text-sm font-semibold ml-5 mr-2">Início</button>
                  <NavigationMenuTrigger>Oportunidades</NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <NavigationMenuLink>Todas</NavigationMenuLink>
                    <NavigationMenuLink>COPEL</NavigationMenuLink>
                    <NavigationMenuLink>ENERGISA</NavigationMenuLink>
                  </NavigationMenuContent>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuTrigger>Posts</NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <NavigationMenuLink>Tudo</NavigationMenuLink>
                    <NavigationMenuLink>Curtidas</NavigationMenuLink>
                    <NavigationMenuLink>Republicados</NavigationMenuLink>
                  </NavigationMenuContent>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuTrigger>Métricas</NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <NavigationMenuLink>Tudo</NavigationMenuLink>
                    <NavigationMenuLink>Tarefas</NavigationMenuLink>
                    <NavigationMenuLink>Oportunidades</NavigationMenuLink>
                  </NavigationMenuContent>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
          </div>

          

        </div>
      </div>
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </PageTransition>
  );
}