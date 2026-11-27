const paths={
  customer:'/portal',
  consultant:'/consultant',
  staff:'/consultant',
  admin:'/admin',
  superadmin:'/super-admin'
};

export function workspacePath(role) {
  return Object.hasOwn(paths,role)?paths[role]:null;
}
