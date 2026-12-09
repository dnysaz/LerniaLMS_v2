import admin from "./admin.json";
import auth from "./auth.json";
import common from "./common.json";
import dashboard from "./dashboard.json";
import errors from "./errors.json";
import exportMessages from "./export.json";
import landing from "./landing.json";
import language from "./language.json";
import meta from "./meta.json";
import nav from "./nav.json";
import shell from "./shell.json";
import status from "./status.json";
import student from "./student.json";
import sysadmin from "./sysadmin.json";
import teacher from "./teacher.json";

const messages = {
  meta,
  common,
  nav,
  language,
  shell,
  landing,
  auth,
  admin,
  teacher,
  student,
  sysadmin,
  status,
  dashboard,
  errors,
  export: exportMessages,
};

export default messages;
