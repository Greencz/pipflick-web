import loading from 'components/loading/loading';
import { ServerConnections } from 'lib/jellyfin-apiclient';

function complete(next) {
    loading.show();
    const apiClient = ServerConnections.currentApiClient();
    apiClient.ajax({
        url: apiClient.getUrl('Startup/Complete'),
        type: 'POST'
    }).then(function () {
        loading.hide();
        // Loads the page again, because only now anybody can sign in
        window.location.hash = next;
        window.location.reload();
    });
}

export default function (view) {
    view.querySelector('.btnWizardNext').addEventListener('click', () => complete('#/dashboard/apps/setup'));
    view.querySelector('.btnWizardLater').addEventListener('click', () => complete('#/home'));
}
