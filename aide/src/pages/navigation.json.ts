// Menu latéral de l'aide, lu par Django pour construire le menu DSFR
import navigation from '../content/navigation.json';

export function GET() {
  return new Response(JSON.stringify(navigation));
}
