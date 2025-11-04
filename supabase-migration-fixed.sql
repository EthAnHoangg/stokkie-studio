-- Supabase Migration SQL (FIXED - No Infinite Recursion)
-- Run this in your Supabase SQL Editor: https://app.supabase.com/project/_/sql

-- FIRST: Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Users see own projects" ON projects;
DROP POLICY IF EXISTS "Users can insert own projects" ON projects;
DROP POLICY IF EXISTS "Owners/editors can update projects" ON projects;
DROP POLICY IF EXISTS "Owners can delete projects" ON projects;
DROP POLICY IF EXISTS "Users see members of their projects" ON project_members;
DROP POLICY IF EXISTS "Project owners can manage members" ON project_members;
DROP POLICY IF EXISTS "Users see versions of accessible projects" ON project_versions;
DROP POLICY IF EXISTS "Editors can create versions" ON project_versions;
DROP POLICY IF EXISTS "Users see comments on accessible projects" ON node_comments;
DROP POLICY IF EXISTS "Users can create comments on accessible projects" ON node_comments;
DROP POLICY IF EXISTS "Users can update own comments" ON node_comments;
DROP POLICY IF EXISTS "Users can delete own comments" ON node_comments;

-- Projects (workspaces/workflows)
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  thumbnail TEXT, -- base64 or Storage URL
  is_public BOOLEAN DEFAULT FALSE
);

-- Project members (sharing/permissions)
CREATE TABLE IF NOT EXISTS project_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT CHECK (role IN ('owner', 'editor', 'viewer')) DEFAULT 'viewer',
  invited_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(project_id, user_id)
);

-- Version history (snapshots)
CREATE TABLE IF NOT EXISTS project_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  snapshot JSONB NOT NULL, -- {nodes, connections, viewport}
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  label TEXT, -- optional user label
  UNIQUE(project_id, version_number)
);

-- Comments on nodes
CREATE TABLE IF NOT EXISTS node_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL, -- references CanvasNode.id (client-side ID)
  user_id UUID NOT NULL REFERENCES auth.users(id),
  content TEXT NOT NULL,
  resolved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_project_members_project ON project_members(project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user ON project_members(user_id);
CREATE INDEX IF NOT EXISTS idx_versions_project ON project_versions(project_id, version_number DESC);
CREATE INDEX IF NOT EXISTS idx_comments_project_node ON node_comments(project_id, node_id);
CREATE INDEX IF NOT EXISTS idx_comments_resolved ON node_comments(resolved);

-- Enable Row Level Security
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE node_comments ENABLE ROW LEVEL SECURITY;

-- ============================================
-- FIXED RLS POLICIES (No Infinite Recursion)
-- ============================================

-- RLS Policies for projects
CREATE POLICY "Users see own projects" ON projects FOR SELECT
  USING (
    owner_id = auth.uid() OR 
    is_public = TRUE
  );

CREATE POLICY "Users can insert own projects" ON projects FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owners can update projects" ON projects FOR UPDATE
  USING (owner_id = auth.uid());

CREATE POLICY "Owners can delete projects" ON projects FOR DELETE
  USING (owner_id = auth.uid());

-- RLS Policies for project_members (FIXED - Simple policies)
CREATE POLICY "Users see members of their own projects" ON project_members FOR SELECT
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM projects 
      WHERE id = project_members.project_id 
      AND owner_id = auth.uid()
    )
  );

CREATE POLICY "Project owners can insert members" ON project_members FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM projects 
      WHERE id = project_id AND owner_id = auth.uid()
    )
  );

CREATE POLICY "Project owners can update members" ON project_members FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM projects 
      WHERE id = project_id AND owner_id = auth.uid()
    )
  );

CREATE POLICY "Project owners can delete members" ON project_members FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM projects 
      WHERE id = project_id AND owner_id = auth.uid()
    )
  );

-- RLS Policies for project_versions (SIMPLIFIED)
CREATE POLICY "Users see versions of own projects" ON project_versions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM projects 
      WHERE id = project_versions.project_id 
      AND (owner_id = auth.uid() OR is_public = TRUE)
    )
  );

CREATE POLICY "Project owners can create versions" ON project_versions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM projects 
      WHERE id = project_id AND owner_id = auth.uid()
    )
  );

-- RLS Policies for node_comments (SIMPLIFIED)
CREATE POLICY "Users see comments on own projects" ON node_comments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM projects 
      WHERE id = node_comments.project_id 
      AND (owner_id = auth.uid() OR is_public = TRUE)
    )
  );

CREATE POLICY "Project owners can create comments" ON node_comments FOR INSERT
  WITH CHECK (
    user_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM projects 
      WHERE id = project_id AND owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own comments" ON node_comments FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY "Users can delete own comments" ON node_comments FOR DELETE
  USING (user_id = auth.uid());

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for projects table
DROP TRIGGER IF EXISTS update_projects_updated_at ON projects;
CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Trigger for node_comments table
DROP TRIGGER IF EXISTS update_node_comments_updated_at ON node_comments;
CREATE TRIGGER update_node_comments_updated_at BEFORE UPDATE ON node_comments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- GRANT PERMISSIONS (Important!)
-- ============================================

-- Grant authenticated users access to tables
GRANT SELECT, INSERT, UPDATE, DELETE ON projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON project_members TO authenticated;
GRANT SELECT, INSERT ON project_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON node_comments TO authenticated;

-- Grant usage on sequences (for auto-incrementing IDs)
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;

