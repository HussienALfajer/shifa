// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'waiting_sessions.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WaitingSessions _$WaitingSessionsFromJson(Map<String, dynamic> json) =>
    WaitingSessions(
      sessions: (json['sessions'] as List<dynamic>)
          .map((e) => Session.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$WaitingSessionsToJson(WaitingSessions instance) =>
    <String, dynamic>{'sessions': instance.sessions};
