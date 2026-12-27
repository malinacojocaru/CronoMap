import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { LoginComponent } from './pages/login/login.component';
import { TraseeComponent } from './pages/trasee/trasee.component';
import { TraseeGhidateComponent } from './pages/trasee-ghidate/trasee-ghidate.component';
import { TraseeTematiceComponent } from './pages/trasee-tematice/trasee-tematice.component';
import { GhidComponent } from './pages/ghid/ghid.component';
import { AdminComponent } from './pages/admin/admin.component';
import { authGuard } from './guards/auth.guard';
import { ghidGuard } from './guards/ghid.guard';
import { adminGuard } from './guards/admin.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'login', component: LoginComponent },
  { path: 'trasee-ghidate', component: TraseeGhidateComponent },
  { path: 'trasee-tematice', component: TraseeTematiceComponent },
  { path: 'trasee', component: TraseeComponent, canActivate: [authGuard] },
  { path: 'ghid', component: GhidComponent, canActivate: [ghidGuard] },
  { path: 'admin', component: AdminComponent, canActivate: [adminGuard] },
  { path: '**', redirectTo: '' },
];
