# Vibelyri

Statyczna aplikacja webowa. Wgraj zawartość tego folderu do głównego katalogu repozytorium GitHub podłączonego do Vercel.

## Co działa
- responsywny interfejs Vibelyri;
- wyszukiwanie tekstów przez publiczne API LRCLIB;
- wybór wyników z tekstem zsynchronizowanym (LRC) lub zwykłym tekstem;
- lokalne odtwarzanie plików audio z urządzenia;
- podświetlanie i przewijanie aktualnej linijki na podstawie znaczników czasu LRC;
- PWA / podstawowy cache aplikacji.

## Czego ta wersja NIE robi
- nie przechwytuje ani nie analizuje strumienia audio Spotify;
- nie ma logowania Spotify ani integracji OAuth;
- nie rozpoznaje śpiewanych słów przez AI;
- nie pobiera pełnych tekstów z Genius;
- nie ma kont użytkowników, backendu, płatności ani subskrypcji.

## Uruchomienie
Wystarczy hosting statyczny, np. Vercel. Funkcje audio i service worker najlepiej testować na HTTPS lub localhost.

## Uwaga prawna
LRCLIB i dostępność tekstu nie gwarantują praw do dowolnego komercyjnego wykorzystania tekstów. Przed uruchomieniem publicznej lub płatnej usługi należy sprawdzić warunki dostawców i uzyskać wymagane licencje. Użytkownik powinien dodawać wyłącznie audio, do którego ma odpowiednie prawa.

## Integracja Spotify (etap 1)
- Logowanie przez OAuth 2.0 Authorization Code with PKCE, bez Client Secret w kodzie przeglądarki.
- Wyszukiwanie utworów w katalogu Spotify.
- Wykrywanie aktualnie odtwarzanego utworu i pozycji przez Spotify Web API.
- Przy wyborze utworu automatyczne wyszukiwanie tekstu w LRCLIB.

### Konfiguracja
1. Utwórz aplikację w Spotify Developer Dashboard.
2. Skopiuj jej Client ID.
3. W app.js zastąp PASTE_SPOTIFY_CLIENT_ID_HERE swoim Client ID.
4. Dodaj dokładny Redirect URI: https://vibely-beryl-six.vercel.app/
5. Zapisz zmiany i poczekaj na wdrożenie Vercel.
6. Jeśli aplikacja jest w trybie Development, dodaj konto testowe w User Management, jeśli Spotify tego wymaga.

Nie umieszczaj Client Secret w plikach frontendowych ani w publicznym repozytorium. Odczyt i sterowanie odtwarzaniem wymagają odpowiednich zgód użytkownika i aktywnej sesji Spotify. Odtwarzanie w Vibelyri jest realizowane przez Spotify Web Playback SDK i wymaga Spotify Premium. Po połączeniu aplikacja rejestruje urządzenie Vibelyri w Spotify Connect; wybrany utwór można uruchomić bezpośrednio w przeglądarce.
