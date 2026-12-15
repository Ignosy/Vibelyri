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
