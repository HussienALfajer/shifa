// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_session.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MySession _$MySessionFromJson(Map<String, dynamic> json) => MySession(
  lastClose: json['lastClose'] == null
      ? null
      : SessionLastClose.fromJson(json['lastClose'] as Map<String, dynamic>),
  movements: (json['movements'] as List<dynamic>)
      .map((e) => SessionMovement.fromJson(e as Map<String, dynamic>))
      .toList(),
  session: json['session'] == null
      ? null
      : Session.fromJson(json['session'] as Map<String, dynamic>),
);

Map<String, dynamic> _$MySessionToJson(MySession instance) => <String, dynamic>{
  'lastClose': instance.lastClose,
  'movements': instance.movements,
  'session': instance.session,
};
