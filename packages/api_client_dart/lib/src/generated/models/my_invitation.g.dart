// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_invitation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyInvitation _$MyInvitationFromJson(Map<String, dynamic> json) => MyInvitation(
  canAnswer: json['canAnswer'] as bool,
  clinicName: json['clinicName'] as String,
  expired: json['expired'] as bool,
  expiresAt: DateTime.parse(json['expiresAt'] as String),
  id: json['id'] as String,
  roles: (json['roles'] as List<dynamic>)
      .map((e) => InvitationRole.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$MyInvitationToJson(MyInvitation instance) =>
    <String, dynamic>{
      'canAnswer': instance.canAnswer,
      'clinicName': instance.clinicName,
      'expired': instance.expired,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'id': instance.id,
      'roles': instance.roles,
    };
