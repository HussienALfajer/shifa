// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_rejected.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineRejected _$OfflineRejectedFromJson(Map<String, dynamic> json) =>
    OfflineRejected(
      code: $enumDecode(_$OfflineRejectedCodeEnumMap, json['code']),
    );

Map<String, dynamic> _$OfflineRejectedToJson(OfflineRejected instance) =>
    <String, dynamic>{'code': instance.code};

const _$OfflineRejectedCodeEnumMap = {
  OfflineRejectedCode.validationFailed: 'validation_failed',
  OfflineRejectedCode.forbidden: 'forbidden',
  OfflineRejectedCode.notFound: 'not_found',
  OfflineRejectedCode.commandIdTaken: 'command_id_taken',
  OfflineRejectedCode.dependsOnFailed: 'depends_on_failed',
  OfflineRejectedCode.tooOld: 'too_old',
  OfflineRejectedCode.serverError: 'server_error',
  OfflineRejectedCode.discountAboveLimit: 'discount_above_limit',
  OfflineRejectedCode.noSession: 'no_session',
  OfflineRejectedCode.rateUnknown: 'rate_unknown',
};
