/**
* jamstash.settings.service Module
*
* Houses Jamstash's global settings and a few utility functions.
*/
angular.module('jamstash.settings.service', ['jamstash.playlist.export'])

.service('globals', ['playlistExporter', function (playlistExporter) {
    'use strict';

    this.SearchTypes = [
        { id: 0, name: "Song" },
        { id: 1, name: "Album" },
        { id: 2, name: "Artist" }
    ];
    this.Layouts = [
        { id: "grid", name: "Grid" },
        { id: "list", name: "List" }
    ];
    this.AlbumSorts = [
        { id: "default", name: "Default Sort" },
        { id: "artist", name: "Artist" },
        { id: "album", name: "Album" },
        { id: "track", name: "Track" },
        { id: "createdate desc", name: "Date Added" }
    ];
    this.settings = {
        // Subsonic
        /* Demo Server
        Username: "android-guest"),
        Password: "guest"),
        Server: "http://subsonic.org/demo"),
        */
        Url: "http://jamstash.com/#/archive/",
        Username: "",
        Password: "",
        Server: "",
        Timeout: 20000,
        Protocol: "jsonp",
        ApplicationName: "Jamstash",
        ApiVersion: "1.6.0",
        AutoPlaylists: "",
        AutoPlaylistSize: 25,
        AutoAlbumSize: 15,
        PlaylistExport: playlistExporter.preferences(),
        // General
        HideAZ: false,
        ScrollTitle: true,
        NotificationSong: true,
        NotificationNowPlaying: false,
        SaveTrackPosition: false,
        ForceFlash: false,
        Theme: "Default",
        Language: "en",
        DefaultLibraryLayout: this.Layouts[0],
        DefaultSearchType: this.SearchTypes[0].id,
        DefaultAlbumSort: this.AlbumSorts[0],
        DefaultArchiveAlbumSort: "date desc",
        Jukebox: false,
        AutoPlay: true,
        LoopQueue: false,
        Repeat: false,
        // Advanced
        Debug: false,
        EstimateLength: true,
        ShowQueue: false
    };
    this.SavedCollections = [];
    this.Player1 = '#playdeck_1';
    this.archiveUrl = 'https://archive.org/';
    this.ChangeLog = null;
    this.Messages = [];

    this.BaseURL = function () { return this.settings.Server.replace(/\/+$/, '') + '/rest'; };
    this.BaseParams = function () { var s = this.settings; return 'u=' + encodeURIComponent(s.Username) + '&p=' + encodeURIComponent(s.Password) + '&f=' + encodeURIComponent(s.Protocol) + '&v=' + encodeURIComponent(s.ApiVersion) + '&c=' + encodeURIComponent(s.ApplicationName); };
    this.BaseJSONParams = function () { var s = this.settings; return 'u=' + encodeURIComponent(s.Username) + '&p=' + encodeURIComponent(s.Password) + '&f=json&v=' + encodeURIComponent(s.ApiVersion) + '&c=' + encodeURIComponent(s.ApplicationName); };
}])

.factory('json', ['$http', function ($http) { // Deferred loading
    'use strict';

    return {
        getCollections: function (callback) {
            $http.get('archive/json_collections.json').success(callback);
        },
        getChangeLog: function (callback) {
            $http.get('common/json_changelog.json').success(callback);
        }
    };
}]);
