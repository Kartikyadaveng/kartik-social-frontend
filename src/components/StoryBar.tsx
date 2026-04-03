import React, { useEffect, useState } from "react";
import { apiClient, resolveAssetUrl } from "@/api/client";
import type { User } from "@/types";

const StoryBar: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    apiClient<User[]>("/users/stories")
      .then(setUsers)
      .catch(() => setUsers([]));
  }, []);

  return (
    <div className="mb-6 flex gap-4 overflow-x-auto scrollbar-hide py-2">
      {users.map((u) => (
        <div key={u._id} className="flex flex-col items-center gap-1 shrink-0">
          <div className="story-ring">
            <div className="h-16 w-16 rounded-full bg-secondary overflow-hidden border-2 border-background">
              {u.avatar ? (
                <img src={resolveAssetUrl(u.avatar)} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-display font-bold text-primary text-lg">
                  {u.displayName?.[0] || "?"}
                </div>
              )}
            </div>
          </div>
          <span className="text-xs text-muted-foreground truncate w-16 text-center">
            {u.username}
          </span>
        </div>
      ))}
      {users.length === 0 &&
        Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex flex-col items-center gap-1 shrink-0">
            <div className="h-[68px] w-[68px] rounded-full bg-muted animate-pulse" />
            <div className="h-3 w-12 rounded bg-muted animate-pulse" />
          </div>
        ))}
    </div>
  );
};

export default StoryBar;
