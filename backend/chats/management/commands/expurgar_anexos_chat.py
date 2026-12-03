from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from chats.models import AnexoConversa


class Command(BaseCommand):
    help = "Exclui os arquivos de chat removidos há pelo menos 30 dias e preserva a auditoria."

    def handle(self, *args, **options):
        agora = timezone.now()
        vencidos = AnexoConversa.objects.filter(
            removido_em__lte=agora - timedelta(days=30), expurgado_em__isnull=True,
        )
        total = 0
        falhas = 0
        for anexo in vencidos.iterator():
            try:
                anexo.arquivo.delete(save=False)
            except OSError as exc:
                self.stderr.write(f"Falha ao expurgar anexo {anexo.pk}: {exc}")
                falhas += 1
                continue
            total += vencidos.filter(pk=anexo.pk).update(arquivo="", expurgado_em=agora)
        self.stdout.write(f"Arquivos expurgados: {total}")
        if falhas:
            raise CommandError(f"{falhas} arquivo(s) aguardam nova tentativa de expurgo.")
