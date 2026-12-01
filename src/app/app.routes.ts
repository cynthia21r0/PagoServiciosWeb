import { Routes } from '@angular/router';
import { authGuard, publicOnlyGuard } from './core/guards/auth.guard';
import { ForgotPasswordComponent } from './features/auth/forgot-password/forgot-password.component';
import { LoginComponent } from './features/auth/login/login.component';
import { ProfileComponent } from './features/auth/profile/profile.component';
import { RegisterComponent } from './features/auth/register/register.component';
import { SecurityComponent } from './features/auth/security/security.component';
import { TwoFactorComponent } from './features/auth/two-factor/two-factor.component';
import { CatalogComponent } from './features/catalog/catalog.component';
import { HistoryComponent } from './features/history/history.component';
import { PurchaseComponent } from './features/purchases/purchase.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'catalogo' },
  { path: 'login', component: LoginComponent, canActivate: [publicOnlyGuard] },
  { path: 'registro', component: RegisterComponent, canActivate: [publicOnlyGuard] },
  { path: 'recuperar-contrasena', component: ForgotPasswordComponent, canActivate: [publicOnlyGuard] },
  { path: '2fa', component: TwoFactorComponent },
  { path: 'catalogo', component: CatalogComponent, canActivate: [authGuard] },
  { path: 'comprar', component: PurchaseComponent, canActivate: [authGuard] },
  { path: 'historial', component: HistoryComponent, canActivate: [authGuard] },
  { path: 'perfil', component: ProfileComponent, canActivate: [authGuard] },
  { path: 'seguridad', component: SecurityComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: 'catalogo' },
];
