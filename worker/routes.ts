// Gerado a partir de functions/api (mesmas rotas do Cloudflare Pages). Ao criar um arquivo novo
// em functions/api, adicione-o aqui; o teste worker/routes.test.ts confere que nenhum ficou de fora.
import { route, type Route } from "./router";
import * as r0 from "../functions/api/admin/bootstrap";
import * as r1 from "../functions/api/auth/login";
import * as r2 from "../functions/api/auth/logout";
import * as r3 from "../functions/api/auth/me";
import * as r4 from "../functions/api/custom-fields";
import * as r5 from "../functions/api/custom-fields/[id]";
import * as r6 from "../functions/api/health";
import * as r7 from "../functions/api/projects";
import * as r8 from "../functions/api/projects/[id]";
import * as r9 from "../functions/api/tags";
import * as r10 from "../functions/api/tags/[id]";
import * as r11 from "../functions/api/tasks";
import * as r12 from "../functions/api/tasks/[id]";
import * as r13 from "../functions/api/tasks/[id]/comments";
import * as r14 from "../functions/api/tasks/[id]/comments/[commentId]";
import * as r15 from "../functions/api/tasks/[id]/custom-fields";
import * as r16 from "../functions/api/tasks/[id]/dependencies";
import * as r17 from "../functions/api/tasks/[id]/links";
import * as r18 from "../functions/api/tasks/[id]/links/[linkId]";
import * as r19 from "../functions/api/tasks/[id]/recurrence";
import * as r22 from "../functions/api/tasks/[id]/tags";
import * as r23 from "../functions/api/tasks/[id]/time-entries";
import * as r24 from "../functions/api/tasks/[id]/time-entries/[entryId]";
import * as rMembers from "../functions/api/members";
import * as rMember from "../functions/api/members/[id]";
import * as rPassword from "../functions/api/auth/password";
import * as rPlanning from "../functions/api/planning";
import * as rSprints from "../functions/api/sprints";
import * as rSprint from "../functions/api/sprints/[id]";
import * as rSprintClose from "../functions/api/sprints/[id]/close";
import * as rSprintTasks from "../functions/api/sprint-tasks";
import * as rGoals from "../functions/api/goals";
import * as rGoal from "../functions/api/goals/[id]";
import * as rGoalCheckIns from "../functions/api/goals/[id]/check-ins";
import * as rGoalKrTasks from "../functions/api/goals/[id]/key-result-tasks";
import * as rClaudeAuthorize from "../functions/api/claude/authorize";
import * as rClaudeConnections from "../functions/api/claude/connections";
import * as rClaudeConnection from "../functions/api/claude/connections/[id]";
import * as rChanges from "../functions/api/changes";
import * as r25 from "../functions/api/trash";
import * as r26 from "../functions/api/trash/[id]";

export const ROUTES: Route[] = [
  route("/api/claude/connections/:id", rClaudeConnection),
  route("/api/claude/connections", rClaudeConnections),
  route("/api/claude/authorize", rClaudeAuthorize),
  route("/api/sprints/:id/close", rSprintClose),
  route("/api/goals/:id/check-ins", rGoalCheckIns),
  route("/api/goals/:id/key-result-tasks", rGoalKrTasks),
  route("/api/sprints/:id", rSprint),
  route("/api/goals/:id", rGoal),
  route("/api/sprints", rSprints),
  route("/api/sprint-tasks", rSprintTasks),
  route("/api/goals", rGoals),
  route("/api/planning", rPlanning),
  route("/api/tasks/:id/comments/:commentId", r14),
  route("/api/tasks/:id/links/:linkId", r18),
  route("/api/tasks/:id/time-entries/:entryId", r24),
  route("/api/tasks/:id/comments", r13),
  route("/api/tasks/:id/custom-fields", r15),
  route("/api/tasks/:id/dependencies", r16),
  route("/api/tasks/:id/links", r17),
  route("/api/tasks/:id/recurrence", r19),
  route("/api/tasks/:id/tags", r22),
  route("/api/tasks/:id/time-entries", r23),
  route("/api/admin/bootstrap", r0),
  route("/api/auth/login", r1),
  route("/api/auth/logout", r2),
  route("/api/auth/me", r3),
  route("/api/auth/password", rPassword),
  route("/api/members/:id", rMember),
  route("/api/custom-fields/:id", r5),
  route("/api/projects/:id", r8),
  route("/api/tags/:id", r10),
  route("/api/tasks/:id", r12),
  route("/api/trash/:id", r26),
  route("/api/custom-fields", r4),
  route("/api/changes", rChanges),
  route("/api/health", r6),
  route("/api/members", rMembers),
  route("/api/projects", r7),
  route("/api/tags", r9),
  route("/api/tasks", r11),
  route("/api/trash", r25)
];
