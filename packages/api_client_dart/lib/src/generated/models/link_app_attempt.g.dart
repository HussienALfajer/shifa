// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'link_app_attempt.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LinkAppAttempt _$LinkAppAttemptFromJson(Map<String, dynamic> json) =>
    LinkAppAttempt(
      attemptId: json['attemptId'] as String,
      commandId: json['commandId'] as String,
      idSeen: json['idSeen'] as bool,
      relation: $enumDecode(_$PersonRelationEnumMap, json['relation']),
    );

Map<String, dynamic> _$LinkAppAttemptToJson(LinkAppAttempt instance) =>
    <String, dynamic>{
      'attemptId': instance.attemptId,
      'commandId': instance.commandId,
      'idSeen': instance.idSeen,
      'relation': instance.relation,
    };

const _$PersonRelationEnumMap = {
  PersonRelation.self: 'self',
  PersonRelation.child: 'child',
  PersonRelation.parent: 'parent',
  PersonRelation.spouse: 'spouse',
  PersonRelation.sibling: 'sibling',
  PersonRelation.other: 'other',
};
