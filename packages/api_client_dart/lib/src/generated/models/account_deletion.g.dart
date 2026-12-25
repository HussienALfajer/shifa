// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'account_deletion.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AccountDeletion _$AccountDeletionFromJson(Map<String, dynamic> json) =>
    AccountDeletion(
      cancelled: (json['cancelled'] as num).toInt(),
      deletesOn: DateTime.parse(json['deletesOn'] as String),
      kept: (json['kept'] as num).toInt(),
    );

Map<String, dynamic> _$AccountDeletionToJson(AccountDeletion instance) =>
    <String, dynamic>{
      'cancelled': instance.cancelled,
      'deletesOn': instance.deletesOn.toIso8601String(),
      'kept': instance.kept,
    };
